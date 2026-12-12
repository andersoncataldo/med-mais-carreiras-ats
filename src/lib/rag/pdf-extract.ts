import zlib from "node:zlib";

export interface PdfExtractionResult {
  text: string;
  extractedChars: number;
  usedFallback: boolean;
}

const MAX_STREAMS = 120;
const MAX_DECOMPRESSED_BYTES = 2 * 1024 * 1024; // 2 MB anti-zip-bomb limit
const MAX_OUTPUT_CHARS = 18_000;

function decodePdfLiteralString(raw: string): string {
  let out = "";
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === "\\" && i + 1 < raw.length) {
      const next = raw[++i];
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "(" || next === ")" || next === "\\") out += next;
      else if (/[0-7]/.test(next)) {
        let oct = next;
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function extractTextOperators(content: string): string[] {
  const pieces: string[] = [];
  // Matches (...) Tj or [(...) -12 (...)] TJ blocks
  const textBlockRegex = /BT([\s\S]*?)ET/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = textBlockRegex.exec(content)) !== null) {
    const block = blockMatch[1];
    const litRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    let litMatch: RegExpExecArray | null;
    const lineParts: string[] = [];
    while ((litMatch = litRegex.exec(block)) !== null) {
      const decoded = decodePdfLiteralString(litMatch[1]).trim();
      if (decoded) lineParts.push(decoded);
    }
    if (lineParts.length > 0) {
      pieces.push(lineParts.join(" "));
    }
  }
  return pieces;
}

/**
 * Extrai texto legível de currículos PDF no servidor sem dependências nativas.
 * Protegido contra zip-bombs e PDFs escaneados (retorna string vazia com segurança).
 */
export function extractTextFromPdfBuffer(buffer: Buffer): PdfExtractionResult {
  if (!buffer || buffer.length < 16) {
    return { text: "", extractedChars: 0, usedFallback: true };
  }

  const raw = buffer.toString("latin1");
  if (!raw.includes("%PDF")) {
    return { text: "", extractedChars: 0, usedFallback: true };
  }

  const chunks: string[] = [];
  let totalDecompressed = 0;
  let streamCount = 0;

  // 1. Extrai streams FlateDecode comprimidos
  const streamRegex = /stream\r?\n([\s\S]*?)\r?\nendstream/g;
  let match: RegExpExecArray | null;
  while ((match = streamRegex.exec(raw)) !== null && streamCount < MAX_STREAMS) {
    streamCount++;
    const streamData = match[1];
    const streamBuf = Buffer.from(streamData, "latin1");
    let decodedContent: string | null = null;

    try {
      const inflated = zlib.inflateSync(streamBuf, {
        maxOutputLength: 512 * 1024,
      });
      totalDecompressed += inflated.length;
      if (totalDecompressed > MAX_DECOMPRESSED_BYTES) break;
      decodedContent = inflated.toString("latin1");
    } catch {
      // Pode ser stream não comprimido com texto direto
      if (streamData.includes("BT") && streamData.includes("ET")) {
        decodedContent = streamData;
      }
    }

    if (decodedContent) {
      const extracted = extractTextOperators(decodedContent);
      if (extracted.length > 0) {
        chunks.push(extracted.join("\n"));
      }
    }
  }

  // 2. Fallback para PDFs simples sem stream FlateDecode
  if (chunks.length === 0) {
    const direct = extractTextOperators(raw);
    if (direct.length > 0) {
      chunks.push(direct.join("\n"));
    }
  }

  const cleaned = chunks
    .join("\n")
    .replace(/[^\x20-\x7E\xA0-\xFF\n\t]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_OUTPUT_CHARS);

  return {
    text: cleaned,
    extractedChars: cleaned.length,
    usedFallback: cleaned.length < 30,
  };
}

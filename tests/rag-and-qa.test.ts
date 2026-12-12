import { describe, expect, it } from "vitest";
import zlib from "node:zlib";
import { extractTextFromPdfBuffer } from "@/lib/rag/pdf-extract";
import {
  chunkDocument,
  computeDeterministicAffinity,
  extractSkills,
  generateLocalJobBlueprint,
  scoreTalentMatch,
} from "@/lib/rag/engine";
import {
  computeStageAging,
  formatCurrencyBRL,
  formatDateBR,
  parseDateEndOfDayISO,
} from "@/lib/utils";

describe("RAG PDF Extractor (pdf-extract.ts)", () => {
  it("extracts readable text from uncompressed PDF text blocks", () => {
    const fakePdf = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<< /Length 55 >>\nstream\nBT /F1 12 Tf (Experiencia com WMS e controle de estoque ANVISA) Tj ET\nendstream\nendobj\n%%EOF",
      "latin1"
    );
    const result = extractTextFromPdfBuffer(fakePdf);
    expect(result.text).toContain("Experiencia com WMS");
    expect(result.usedFallback).toBe(false);
  });

  it("extracts text from FlateDecode compressed PDF streams", () => {
    const content = Buffer.from(
      "BT /F1 12 Tf (Desenvolvedor Full-Stack TypeScript PostgreSQL ERP WinThor) Tj ET",
      "latin1"
    );
    const compressed = zlib.deflateSync(content);
    const pdfBuffer = Buffer.concat([
      Buffer.from("%PDF-1.4\nstream\n", "latin1"),
      compressed,
      Buffer.from("\nendstream\n%%EOF", "latin1"),
    ]);
    const result = extractTextFromPdfBuffer(pdfBuffer);
    expect(result.text).toContain("Desenvolvedor Full-Stack");
    expect(result.extractedChars).toBeGreaterThan(30);
  });

  it("handles non-PDF or empty buffers gracefully without throwing", () => {
    expect(extractTextFromPdfBuffer(Buffer.from("not a pdf")).text).toBe("");
    expect(extractTextFromPdfBuffer(Buffer.alloc(0)).usedFallback).toBe(true);
  });
});

describe("Hybrid RAG Engine (engine.ts)", () => {
  it("extracts domain skills for healthcare distribution & tech", () => {
    const skills = extractSkills(
      "Atuei 4 anos em centro de distribuição farmacêutica com WMS, controle de validade FEFO, normas ANVISA e ERP WinThor."
    );
    expect(skills).toContain("Logística & CD");
    expect(skills).toContain("WMS / Controle de Estoque");
    expect(skills).toContain("ANVISA / Boas Práticas (BPF)");
    expect(skills).toContain("ERP (WinThor / TOTVS / SAP)");
  });

  it("chunks documents cleanly while respecting maxChars", () => {
    const longText =
      "Primeira frase sobre gestão de estoque. Segunda frase sobre expedição de medicamentos. Terceira frase sobre inventário rotativo e acuracidade.";
    const chunks = chunkDocument(longText, 85);
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.length <= 120)).toBe(true);
  });

  it("computes explainable RAG affinity with citations and tailored interview questions", () => {
    const analysis = computeDeterministicAffinity({
      job: {
        title: "Desenvolvedor(a) Full-Stack Pleno",
        departmentName: "Tecnologia",
        location_city: "Goiânia",
        location_state: "GO",
        work_model: "hibrido",
        summary: "Desenvolvimento de aplicações web integradas ao ERP.",
        description: "Construir APIs REST e interfaces modernas em React.",
        requirements:
          "- Experiência com TypeScript, React e Next.js\n- Banco de dados PostgreSQL e SQL\n- Integração com ERP WinThor",
        differentials: "- Vivência em distribuidora de saúde",
      },
      candidate: {
        full_name: "Mariana Costa Ferreira",
        city: "Goiânia",
        state: "GO",
        professional_summary:
          "Engenheira de Software com 5 anos em TypeScript, React, Next.js, PostgreSQL e integrações ERP.",
      },
      application: {
        screening_score: 100,
        knockout_passed: true,
        answers: { "Possui experiência com SQL?": "Sim" },
      },
    });

    expect(analysis.affinityScore).toBeGreaterThanOrEqual(75);
    expect(analysis.matchedSkills).toContain("TypeScript / React / Next.js");
    expect(analysis.matchedSkills).toContain("SQL / PostgreSQL / APIs");
    expect(analysis.citations.length).toBeGreaterThanOrEqual(2);
    expect(analysis.suggestedQuestions.length).toBeGreaterThanOrEqual(3);
    expect(analysis.governanceNote).toContain("LGPD Art. 20");
  });

  it("caps affinity score when a knockout requirement fails", () => {
    const analysis = computeDeterministicAffinity({
      job: {
        title: "RCA Vendas Externas",
        location_city: "Goiânia",
        location_state: "GO",
        work_model: "presencial",
        summary: "Representação comercial em farmácias.",
        description: "Visitas em carteira B2B.",
        requirements: "- Possuir CNH B e veículo próprio\n- Experiência em vendas",
      },
      candidate: {
        full_name: "Candidato Teste",
        city: "Goiânia",
        state: "GO",
        professional_summary: "Experiência em vendas externas B2B em farmácias.",
      },
      application: {
        screening_score: 0,
        knockout_passed: false,
      },
    });

    expect(analysis.affinityScore).toBeLessThanOrEqual(48);
  });

  it("matches conceptual queries via synonym expansion in talent bank", () => {
    const match = scoreTalentMatch("armazem validade medicamentos", {
      full_name: "Carlos Logística",
      city: "Aparecida de Goiânia",
      state: "GO",
      professional_summary:
        "Especialista em logística de CD com WMS, FEFO e boas práticas ANVISA.",
    });
    expect(match.score).toBeGreaterThan(0.25);
    expect(match.evidenceSnippet).toContain("WMS");
  });

  it("generates structured job blueprint + screening questions locally", () => {
    const bp = generateLocalJobBlueprint({
      title: "Analista de Logística Farmacêutica",
      departmentName: "Logística",
      workModel: "presencial",
      employmentType: "clt",
      city: "Goiânia",
      state: "GO",
    });
    expect(bp.summary).toContain("Logística");
    expect(bp.requirements).toContain("WMS");
    expect(bp.suggestedQuestions.length).toBe(3);
  });
});

describe("QA Regression Fixes (Timezone, Currency & SLA)", () => {
  it("formats Postgres DATE strings without -1 day UTC shift", () => {
    expect(formatDateBR("2026-12-20")).toBe("20/12/2026");
    expect(formatDateBR("2027-01-01")).toBe("01/01/2027");
  });

  it("parses job closes_at as end-of-day Brazil time (23:59:59-03:00)", () => {
    const iso = parseDateEndOfDayISO("2026-12-20");
    expect(iso).toBe("2026-12-21T02:59:59.000Z");
  });

  it("preserves centavos in legal offer currency formatting", () => {
    const formatted = formatCurrencyBRL(2850.75, { showCents: true });
    expect(formatted).toContain("2.850,75");
  });

  it("computes stage SLA aging accurately", () => {
    const now = Date.parse("2026-12-12T12:00:00Z");
    const overdue = computeStageAging("inscrito", "2026-12-07T12:00:00Z", now);
    expect(overdue.status).toBe("overdue");
    expect(overdue.days).toBe(5);

    const ok = computeStageAging("inscrito", "2026-12-12T06:00:00Z", now);
    expect(ok.status).toBe("ok");

    const terminal = computeStageAging("contratado", "2026-01-01T00:00:00Z", now);
    expect(terminal.status).toBe("ok");
  });
});

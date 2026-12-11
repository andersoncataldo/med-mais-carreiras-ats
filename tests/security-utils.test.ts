import { describe, expect, it, beforeEach } from "vitest";
import {
  evaluateScreeningAnswers,
  sanitizeRedirectPath,
} from "@/lib/constants";
import {
  buildWhatsAppUrl,
  csvSafeCell,
  escapeHtml,
  formatPhoneBR,
  isSafeHttpUrl,
  slugify,
  unwrapOne,
} from "@/lib/utils";
import { checkRateLimit, clearRateLimitsForTest } from "@/lib/rate-limit";
import { buildInterviewIcs } from "@/lib/email";

describe("Segurança — Open Redirect (sanitizeRedirectPath)", () => {
  it("permite caminhos relativos internos seguros", () => {
    expect(sanitizeRedirectPath("/admin/kanban?vaga=123", "/admin")).toBe(
      "/admin/kanban?vaga=123"
    );
    expect(sanitizeRedirectPath("/candidato", "/")).toBe("/candidato");
  });

  it("bloqueia URLs externas, protocol-relative e backslashes", () => {
    expect(sanitizeRedirectPath("https://evil.com/phish", "/admin")).toBe(
      "/admin"
    );
    expect(sanitizeRedirectPath("//evil.com/phish", "/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("/\\evil.com", "/admin")).toBe("/admin");
    expect(sanitizeRedirectPath("javascript:alert(1)", "/admin")).toBe("/admin");
    expect(sanitizeRedirectPath(null, "/candidato")).toBe("/candidato");
  });
});

describe("Segurança — CSV Formula Injection (csvSafeCell)", () => {
  it("neutraliza células que começam com operadores de fórmula", () => {
    expect(csvSafeCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(csvSafeCell("+2+3")).toBe(`"'+2+3"`);
    expect(csvSafeCell("-10+5")).toBe(`"'-10+5"`);
    expect(csvSafeCell("@SUM(A1:A2)")).toBe(`"'@SUM(A1:A2)"`);
  });

  it("preserva valores normais e escapa aspas duplas", () => {
    expect(csvSafeCell('Maria "Clara"')).toBe(`"Maria ""Clara"""`);
    expect(csvSafeCell("Goiânia")).toBe(`"Goiânia"`);
  });
});

describe("Segurança — Validação de URL e Escape HTML", () => {
  it("aceita apenas http/https em isSafeHttpUrl", () => {
    expect(isSafeHttpUrl("https://linkedin.com/in/exemplo")).toBe(true);
    expect(isSafeHttpUrl("http://portfolio.exemplo.com")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeHttpUrl("ftp://files.local")).toBe(false);
    expect(isSafeHttpUrl("")).toBe(false);
  });

  it("escapa entidades HTML perigosas", () => {
    expect(escapeHtml('<script>alert("x" & \'y\')</script>')).toBe(
      "&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;"
    );
  });
});

describe("Regras de Negócio — Triagem Automática e Knockout", () => {
  const questions = [
    {
      question_text: "Possui CNH B?",
      is_knockout: true,
      expected_answer: "Sim",
    },
    {
      question_text: "Experiência com WMS?",
      is_knockout: false,
      expected_answer: "Sim",
    },
    {
      question_text: "Pretensão salarial?",
      is_knockout: false,
      expected_answer: null,
    },
  ];

  it("retorna 100% e knockoutPassed=true quando atende tudo", () => {
    const res = evaluateScreeningAnswers(questions, {
      "Possui CNH B?": "Sim",
      "Experiência com WMS?": "sim",
      "Pretensão salarial?": "R$ 3.000",
    });
    expect(res).toEqual({ screeningScore: 100, knockoutPassed: true });
  });

  it("retorna 50% e knockoutPassed=true se falhou apenas item não eliminatório", () => {
    const res = evaluateScreeningAnswers(questions, {
      "Possui CNH B?": "Sim",
      "Experiência com WMS?": "Não",
    });
    expect(res).toEqual({ screeningScore: 50, knockoutPassed: true });
  });

  it("retorna knockoutPassed=false quando falha requisito eliminatório", () => {
    const res = evaluateScreeningAnswers(questions, {
      "Possui CNH B?": "Não",
      "Experiência com WMS?": "Sim",
    });
    expect(res).toEqual({ screeningScore: 50, knockoutPassed: false });
  });

  it("retorna 100% quando não existem perguntas com resposta esperada", () => {
    expect(evaluateScreeningAnswers([], {})).toEqual({
      screeningScore: 100,
      knockoutPassed: true,
    });
  });
});

describe("Utilitários BR — WhatsApp, Telefone, Slug, Unwrap", () => {
  it("não corrompe DDD 55 (Santa Maria/RS) ao montar URL do WhatsApp", () => {
    const url = buildWhatsAppUrl("(55) 99988-7766", "Olá");
    expect(url).toContain("https://wa.me/5555999887766?text=");
  });

  it("mantém DDI +55 quando já informado com 13 dígitos", () => {
    const url = buildWhatsAppUrl("+55 (62) 99123-4567", "Oi");
    expect(url).toContain("https://wa.me/5562991234567?text=");
  });

  it("formata telefone celular e fixo brasileiro corretamente", () => {
    expect(formatPhoneBR("62991234567")).toBe("(62) 99123-4567");
    expect(formatPhoneBR("6232123456")).toBe("(62) 3212-3456");
  });

  it("gera slugs limpos sem acentos", () => {
    expect(slugify("Auxiliar de Logística — Expedição")).toBe(
      "auxiliar-de-logistica-expedicao"
    );
  });

  it("unwrapOne extrai item único de array ou objeto", () => {
    expect(unwrapOne([{ id: 1 }])).toEqual({ id: 1 });
    expect(unwrapOne({ id: 2 })).toEqual({ id: 2 });
    expect(unwrapOne(null)).toBeNull();
  });
});

describe("Rate Limiting em memória", () => {
  beforeEach(() => clearRateLimitsForTest());

  it("bloqueia após atingir o limite dentro da janela", () => {
    expect(checkRateLimit("ip:test", 2, 10_000)).toEqual({
      allowed: true,
      remaining: 1,
    });
    expect(checkRateLimit("ip:test", 2, 10_000)).toEqual({
      allowed: true,
      remaining: 0,
    });
    expect(checkRateLimit("ip:test", 2, 10_000)).toEqual({
      allowed: false,
      remaining: 0,
    });
  });
});

describe("Geração de Convite de Calendário (.ics)", () => {
  it("gera VCALENDAR válido e remove caracteres CR contra injeção", () => {
    const ics = buildInterviewIcs({
      title: "Entrevista\r\nINJECTED",
      description: "Linha 1\nLinha 2",
      location: "Matriz, Goiânia; GO",
      startIso: "2026-12-20T14:00:00.000Z",
      durationMinutes: 45,
    });

    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261220T140000Z");
    expect(ics).toContain("DTEND:20261220T144500Z");
    expect(ics).toContain("SUMMARY:Entrevista\\nINJECTED");
    expect(ics).toContain("LOCATION:Matriz\\, Goiânia\\; GO");
    expect(ics).toContain("END:VCALENDAR");
  });
});

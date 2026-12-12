import type { JobQuestion } from "@/lib/types";

export interface RagCitation {
  source: "perfil" | "curriculo" | "triagem" | "localizacao";
  excerpt: string;
}

export interface RagCandidateAnalysis {
  mode: "gemini_llm" | "hybrid_rag_local";
  model: string;
  affinityScore: number;
  summary: string;
  matchedSkills: string[];
  matchedRequirements: string[];
  gaps: string[];
  suggestedQuestions: string[];
  citations: RagCitation[];
  generatedAt: string;
  governanceNote: string;
}

export interface JobCopilotOutput {
  mode: "gemini_llm" | "hybrid_rag_local";
  model: string;
  summary: string;
  description: string;
  requirements: string;
  differentials: string;
  suggestedQuestions: Array<{
    question_text: string;
    question_type: "yes_no" | "text" | "select";
    options?: string[];
    is_required: boolean;
    is_knockout: boolean;
    expected_answer?: string;
  }>;
}

const STOPWORDS_PT = new Set([
  "a", "o", "os", "as", "um", "uma", "de", "do", "da", "dos", "das", "em", "no", "na", "nos", "nas",
  "para", "por", "com", "sem", "sob", "sobre", "entre", "que", "e", "ou", "se", "ser", "ter", "como",
  "mais", "menos", "muito", "muitos", "sua", "seu", "suas", "seus", "pelo", "pela", "pelos", "pelas",
  "este", "esta", "isso", "aqui", "onde", "quando", "ja", "nao", "sim", "ao", "aos", "ate", "apos",
  "anos", "ano", "area", "cargo", "vaga", "vagas", "empresa", "equipe", "trabalho", "atuacao",
  "experiencia", "conhecimento", "conhecimentos", "desejavel", "diferencial", "requisitos", "atividades",
]);

/**
 * Léxico de competências e sinônimos do domínio de distribuidora de saúde + tecnologia + corporativo.
 */
const SKILL_CATALOG: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: "Logística & CD", aliases: ["logistica", "armazem", "deposito", "centro de distribuicao", "expedicao", "recebimento", "separacao", "conferencia"] },
  { canonical: "WMS / Controle de Estoque", aliases: ["wms", "estoque", "inventario", "fifo", "fefo", "lote", "validade", "enderecamento", "coletor"] },
  { canonical: "ANVISA / Boas Práticas (BPF)", aliases: ["anvisa", "boas praticas", "bpf", "bpd", "medicamentos", "farmaceutica", "hospitalar", "correlatos", "cadeia fria", "crf"] },
  { canonical: "RCA / Vendas Externas", aliases: ["rca", "representante comercial", "vendas externas", "prospeccao", "carteira de clientes", "core", "visita medica", "pdv", "farmacias"] },
  { canonical: "Televendas / Inside Sales", aliases: ["televendas", "inside sales", "venda ativa", "vendas internas", "negociacao", "crm", "funil de vendas", "metas"] },
  { canonical: "Compras & Suprimentos", aliases: ["compras", "suprimentos", "cotacao", "fornecedores", "procurement", "curva abc", "supply chain", "reposicao"] },
  { canonical: "ERP (WinThor / TOTVS / SAP)", aliases: ["erp", "winthor", "totvs", "protheus", "sap", "sankhya", "senior", "microsiga", "integracao erp"] },
  { canonical: "Faturamento & Fiscal (NF-e)", aliases: ["faturamento", "fiscal", "nf-e", "nfe", "nota fiscal", "icms", "st", "tributario", "sped", "contabilidade"] },
  { canonical: "Financeiro & Cobrança", aliases: ["financeiro", "contas a pagar", "contas a receber", "fluxo de caixa", "conciliacao", "cobranca", "credito", "tesouraria"] },
  { canonical: "Excel & Power BI / Dados", aliases: ["excel", "power bi", "bi", "dashboards", "indicadores", "kpi", "kpis", "analytics", "dados", "tabelas dinamicas"] },
  { canonical: "TypeScript / React / Next.js", aliases: ["typescript", "react", "next.js", "nextjs", "javascript", "node", "nodejs", "frontend", "fullstack", "full-stack"] },
  { canonical: "SQL / PostgreSQL / APIs", aliases: ["sql", "postgres", "postgresql", "supabase", "mysql", "api", "rest", "backend", "banco de dados", "docker"] },
  { canonical: "Marketing & Comunicação", aliases: ["marketing", "midias sociais", "trafego pago", "endomarketing", "branding", "trade marketing", "design", "copywriting"] },
  { canonical: "Liderança & Gestão de Equipes", aliases: ["lideranca", "supervisao", "gerencia", "gestao de equipe", "gestao de pessoas", "pdi", "feedback", "coordenacao"] },
  { canonical: "CNH / Mobilidade", aliases: ["cnh", "veiculo proprio", "habilitacao", "viagens", "rota"] },
  { canonical: "Serviços Gerais & Conservação", aliases: ["limpeza", "conservacao", "servicos gerais", "higienizacao", "organizacao", "manutencao predial"] },
];

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s./+-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  const norm = normalizeText(text);
  return norm
    .split(/[\s,/]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length >= 2 && !STOPWORDS_PT.has(t));
}

export function extractSkills(text: string): string[] {
  const norm = ` ${normalizeText(text)} `;
  const found: string[] = [];
  for (const entry of SKILL_CATALOG) {
    const matched = entry.aliases.some((alias) => {
      const normAlias = normalizeText(alias);
      return norm.includes(` ${normAlias} `) || (normAlias.length >= 5 && norm.includes(normAlias));
    });
    if (matched) found.push(entry.canonical);
  }
  return found;
}

export function expandQuerySynonyms(query: string): string[] {
  const tokens = new Set(tokenize(query));
  const norm = ` ${normalizeText(query)} `;
  for (const entry of SKILL_CATALOG) {
    const hit = entry.aliases.some((a) => norm.includes(normalizeText(a)));
    if (hit) {
      for (const alias of entry.aliases.slice(0, 4)) {
        for (const t of tokenize(alias)) tokens.add(t);
      }
    }
  }
  return Array.from(tokens);
}

export function chunkDocument(text: string, maxChars = 360): string[] {
  const cleaned = text.replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];
  const sentences = cleaned
    .split(/(?<=[.!?\n])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";
  for (const sentence of sentences) {
    if (current.length + sentence.length + 1 > maxChars && current) {
      chunks.push(current.trim());
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks;
}

function splitRequirementLines(text: string): string[] {
  return text
    .split(/\r?\n|;|•|\u2022/)
    .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
    .filter((l) => l.length >= 8);
}

export interface DeterministicAffinityInput {
  job: {
    title: string;
    departmentName?: string | null;
    location_city: string;
    location_state: string;
    work_model: string;
    summary: string;
    description: string;
    requirements: string;
    differentials?: string | null;
    questions?: JobQuestion[];
  };
  candidate: {
    full_name: string;
    city: string;
    state: string;
    professional_summary?: string | null;
    resume_extracted_text?: string | null;
    extracted_skills?: string[];
  };
  application: {
    answers?: Record<string, string>;
    screening_score?: number | null;
    knockout_passed?: boolean;
  };
}

/**
 * Motor RAG Determinístico (100% gratuito e auditável):
 * recupera trechos reais do perfil/currículo/triagem, calcula afinidade explicável
 * e gera roteiro de entrevista focado nas lacunas identificadas.
 */
export function computeDeterministicAffinity(
  input: DeterministicAffinityInput
): RagCandidateAnalysis {
  const { job, candidate, application } = input;
  const answersText = Object.values(application.answers || {}).join(". ");
  const candidateCorpus = [
    candidate.professional_summary || "",
    candidate.resume_extracted_text || "",
    (candidate.extracted_skills || []).join(" "),
    answersText,
  ]
    .filter(Boolean)
    .join("\n");

  const jobCorpus = [
    job.title,
    job.departmentName || "",
    job.summary,
    job.description,
    job.requirements,
    job.differentials || "",
  ].join("\n");

  const jobSkills = extractSkills(jobCorpus);
  const candSkills = Array.from(
    new Set([...(candidate.extracted_skills || []), ...extractSkills(candidateCorpus)])
  );
  const matchedSkills = jobSkills.filter((s) => candSkills.includes(s));
  const missingSkills = jobSkills.filter((s) => !candSkills.includes(s));

  const candTokens = new Set(expandQuerySynonyms(candidateCorpus));
  const reqLines = splitRequirementLines(
    `${job.requirements}\n${job.differentials || ""}`
  );

  const matchedRequirements: string[] = [];
  const gaps: string[] = [];

  for (const line of reqLines.slice(0, 10)) {
    const lineTokens = tokenize(line);
    if (lineTokens.length === 0) continue;
    const hits = lineTokens.filter((t) => candTokens.has(t)).length;
    const ratio = hits / lineTokens.length;
    if (ratio >= 0.32 || (hits >= 2 && ratio >= 0.22)) {
      matchedRequirements.push(line);
    } else {
      gaps.push(line);
    }
  }

  // Pontuação ponderada explicável (0–100)
  const reqRatio =
    reqLines.length > 0
      ? matchedRequirements.length / Math.min(reqLines.length, 10)
      : matchedSkills.length > 0
        ? 0.7
        : 0.45;

  const skillRatio =
    jobSkills.length > 0
      ? matchedSkills.length / jobSkills.length
      : candSkills.length > 0
        ? 0.6
        : 0.4;

  const screeningVal =
    typeof application.screening_score === "number"
      ? application.screening_score / 100
      : application.knockout_passed === false
        ? 0.25
        : 0.75;

  let locationScore = 0.75;
  if (job.work_model === "remoto") {
    locationScore = 1.0;
  } else if (
    normalizeText(candidate.city) === normalizeText(job.location_city) &&
    normalizeText(candidate.state) === normalizeText(job.location_state)
  ) {
    locationScore = 1.0;
  } else if (normalizeText(candidate.state) === normalizeText(job.location_state)) {
    locationScore = 0.85;
  } else {
    locationScore = 0.45;
  }

  let rawScore = Math.round(
    (reqRatio * 0.45 + screeningVal * 0.3 + skillRatio * 0.15 + locationScore * 0.1) * 100
  );
  if (application.knockout_passed === false) {
    rawScore = Math.min(rawScore, 48);
  }
  const affinityScore = Math.max(12, Math.min(98, rawScore));

  // Citações (Retrieval grounded nos dados reais do candidato)
  const citations: RagCitation[] = [];
  if (candidate.professional_summary?.trim()) {
    citations.push({
      source: "perfil",
      excerpt: candidate.professional_summary.trim().slice(0, 220),
    });
  }

  if (candidate.resume_extracted_text?.trim()) {
    const resumeChunks = chunkDocument(candidate.resume_extracted_text, 220);
    const jobTokens = new Set(tokenize(jobCorpus));
    const scoredChunks = resumeChunks
      .map((chunk) => ({
        chunk,
        score: tokenize(chunk).filter((t) => jobTokens.has(t)).length,
      }))
      .sort((a, b) => b.score - a.score);

    if (scoredChunks[0]?.chunk) {
      citations.push({
        source: "curriculo",
        excerpt: scoredChunks[0].chunk.slice(0, 220),
      });
    }
  }

  if (answersText.trim()) {
    citations.push({
      source: "triagem",
      excerpt: `Respostas da triagem: ${answersText.slice(0, 180)}`,
    });
  }

  citations.push({
    source: "localizacao",
    excerpt: `Localização do candidato: ${candidate.city}/${candidate.state} (vaga ${job.work_model} em ${job.location_city}/${job.location_state}).`,
  });

  // Perguntas de entrevista sob medida focadas nas lacunas reais
  const suggestedQuestions: string[] = [];
  for (const gap of gaps.slice(0, 2)) {
    suggestedQuestions.push(
      `Na prática, qual foi sua vivência mais próxima com "${gap.slice(0, 95)}" e quais resultados concretos você entregou?`
    );
  }
  for (const skill of missingSkills.slice(0, 2)) {
    suggestedQuestions.push(
      `O currículo não detalha experiência direta em ${skill}. Como você lidaria com essa rotina aqui na distribuidora?`
    );
  }
  if (matchedSkills[0]) {
    suggestedQuestions.push(
      `Você destacou aderência em ${matchedSkills[0]}. Conte um caso desafiador que resolveu recentemente nessa frente.`
    );
  }
  if (locationScore < 0.8 && job.work_model !== "remoto") {
    suggestedQuestions.push(
      `A vaga opera em formato ${job.work_model} em ${job.location_city}/${job.location_state}. Como está sua disponibilidade de deslocamento ou mudança?`
    );
  }
  while (suggestedQuestions.length < 4) {
    const fallbacks = [
      `O que mais atraiu você na posição de ${job.title} na Med Mais Saúde e como imagina seus primeiros 90 dias?`,
      "Descreva uma situação em que precisou cumprir prazos rígidos mantendo alta precisão operacional ou qualidade.",
      "Qual foi o erro profissional mais marcante que você corrigiu e o que mudou no seu processo depois disso?",
    ];
    const next = fallbacks[suggestedQuestions.length % fallbacks.length];
    if (!suggestedQuestions.includes(next)) suggestedQuestions.push(next);
    else break;
  }

  const firstName = candidate.full_name.split(" ")[0];
  const strengthText =
    matchedSkills.length > 0
      ? `aderência em ${matchedSkills.slice(0, 3).join(", ")}`
      : matchedRequirements.length > 0
        ? `${matchedRequirements.length} requisito(s) com evidência textual`
        : "perfil inicial a validar na entrevista";

  const gapText =
    gaps.length > 0
      ? `Vale aprofundar ${gaps.length} ponto(s) não evidenciados no resumo/PDF.`
      : "Boa cobertura geral dos requisitos descritos na vaga.";

  const summary = `${firstName} apresenta ${affinityScore}% de aderência estimada para ${job.title}, com destaque para ${strengthText}. ${
    application.knockout_passed === false
      ? "Atenção: houve pendência em critério eliminatório da triagem. "
      : ""
  }${gapText}`;

  return {
    mode: "hybrid_rag_local",
    model: "Hybrid RAG PT-BR (FTS + Taxonomia Saúde)",
    affinityScore,
    summary,
    matchedSkills: matchedSkills.length > 0 ? matchedSkills : candSkills.slice(0, 4),
    matchedRequirements: matchedRequirements.slice(0, 5),
    gaps: gaps.slice(0, 5),
    suggestedQuestions: suggestedQuestions.slice(0, 5),
    citations: citations.slice(0, 4),
    generatedAt: new Date().toISOString(),
    governanceNote:
      "Apoio consultivo à triagem (LGPD Art. 20): a análise apenas organiza evidências do perfil/currículo; a decisão final é sempre humana.",
  };
}

/**
 * Pontua candidatos em busca natural no Banco de Talentos usando expansão semântica
 * + sobreposição de competências (usado em fusão RRF com Postgres FTS/pgvector).
 */
export function scoreTalentMatch(
  query: string,
  candidate: {
    full_name: string;
    city: string;
    state: string;
    professional_summary?: string | null;
    resume_extracted_text?: string | null;
    extracted_skills?: string[];
  }
): { score: number; matchedTerms: string[]; evidenceSnippet: string } {
  const expanded = expandQuerySynonyms(query);
  if (expanded.length === 0) {
    return { score: 0, matchedTerms: [], evidenceSnippet: "" };
  }

  const corpus = [
    candidate.full_name,
    candidate.city,
    candidate.state,
    candidate.professional_summary || "",
    candidate.resume_extracted_text || "",
    (candidate.extracted_skills || []).join(" "),
  ].join(" ");

  const normCorpus = normalizeText(corpus);
  const matchedTerms = expanded.filter((term) => normCorpus.includes(term));
  const queryBaseTokens = tokenize(query);
  const directHits = queryBaseTokens.filter((t) => normCorpus.includes(t));

  // Alinhamento semântico por clusters de competência (permite match conceitual mesmo sem palavra idêntica)
  const querySkills = extractSkills(query);
  const candSkills = Array.from(
    new Set([...(candidate.extracted_skills || []), ...extractSkills(corpus)])
  );
  const sharedSkills = querySkills.filter((s) => candSkills.includes(s));
  const skillClusterScore =
    querySkills.length > 0 ? sharedSkills.length / querySkills.length : 0;

  const baseRatio =
    queryBaseTokens.length > 0 ? directHits.length / queryBaseTokens.length : 0;
  const expandedRatio = matchedTerms.length / Math.max(Math.min(expanded.length, 10), 1);

  const lexicalScore = Math.min(1, baseRatio * 0.7 + Math.min(1, expandedRatio) * 0.3);
  const conceptualScore =
    querySkills.length > 0
      ? Math.min(0.95, skillClusterScore * 0.8 + baseRatio * 0.2)
      : 0;

  const score = Math.min(0.98, Math.max(lexicalScore, conceptualScore));

  const chunks = chunkDocument(
    `${candidate.professional_summary || ""}\n${candidate.resume_extracted_text || ""}`,
    200
  );
  const bestChunk =
    chunks.find((c) => {
      const nc = normalizeText(c);
      return directHits.some((t) => nc.includes(t)) || matchedTerms.some((t) => nc.includes(t));
    }) ||
    candidate.professional_summary?.slice(0, 180) ||
    `${candidate.city}/${candidate.state}`;

  return {
    score,
    matchedTerms: Array.from(
      new Set([...directHits, ...sharedSkills, ...matchedTerms])
    ).slice(0, 6),
    evidenceSnippet: bestChunk,
  };
}

/**
 * Copiloto local de criação de vagas baseado em RAG interno (vagas similares da distribuidora).
 */
export function generateLocalJobBlueprint(input: {
  title: string;
  departmentName: string;
  workModel: string;
  employmentType: string;
  city: string;
  state: string;
  similarJobs?: Array<{ title: string; requirements: string; description: string }>;
}): JobCopilotOutput {
  const deptNorm = normalizeText(input.departmentName);
  const titleNorm = normalizeText(input.title);
  const isTech = deptNorm.includes("tecnologia") || titleNorm.includes("dev") || titleNorm.includes("dados");
  const isLogistics = deptNorm.includes("logistica") || titleNorm.includes("estoque") || titleNorm.includes("expedicao");
  const isSales = deptNorm.includes("vendas") || deptNorm.includes("rca") || deptNorm.includes("televendas");
  const isFinance = deptNorm.includes("financeiro") || deptNorm.includes("compras");

  const summary = `Atuação como ${input.title} na área de ${input.departmentName} (${input.workModel} em ${input.city}/${input.state}), apoiando a operação da distribuidora de saúde com foco em eficiência, qualidade e resultados mensuráveis.`;

  const descriptionLines = [
    `Estamos buscando profissional para atuar como ${input.title} na equipe de ${input.departmentName} da distribuidora.`,
    "",
    "Principais responsabilidades:",
    isTech
      ? "- Desenvolver, manter e integrar sistemas internos, APIs e rotinas de dados conectadas ao ERP da operação."
      : isLogistics
        ? "- Garantir acuracidade de estoque, conferência de lotes/validades (FEFO), expedição ágil e cumprimento das Boas Práticas de Distribuição (ANVISA)."
        : isSales
          ? "- Prospectar, atender e fidelizar carteira de farmácias, clínicas e hospitais, acompanhando metas, margem e mix de produtos."
          : isFinance
            ? "- Conduzir rotinas financeiras/suprimentos com rigor de prazo, conciliação, análise de indicadores e interface com fornecedores."
            : "- Executar e aprimorar processos da área com foco em qualidade de atendimento interno/externo, prazos e indicadores.",
    "- Registrar informações de forma organizada nos sistemas corporativos da empresa.",
    "- Colaborar com lideranças e áreas parceiras (comercial, logística, compras e administrativo) para melhoria contínua.",
  ];

  const reqLines = [
    isTech
      ? "- Experiência prática com desenvolvimento web/APIs, bancos de dados relacionais (SQL/PostgreSQL) e versionamento Git."
      : isLogistics
        ? "- Experiência comprovada em rotinas de centro de distribuição, WMS, controle de estoque ou expedição."
        : isSales
          ? "- Vivência prévia em vendas B2B, televendas ou representação comercial com foco em metas."
          : "- Experiência prévia na função ou em rotinas correlatas da área.",
    "- Organização, comunicação clara e facilidade para trabalhar com sistemas ERP e planilhas.",
    input.workModel !== "remoto"
      ? `- Disponibilidade para atuação ${input.workModel} em ${input.city}/${input.state}.`
      : "- Autonomia e disciplina para trabalho remoto com alinhamentos frequentes com o time.",
  ];

  const diffLines = [
    "- Vivência anterior em distribuidora de medicamentos, produtos de saúde ou atacado/varejo farma.",
    "- Familiaridade com indicadores (KPIs), Excel intermediário/avançado ou ERP WinThor/TOTVS.",
  ];

  if (input.similarJobs && input.similarJobs.length > 0) {
    diffLines.push(
      `- Referência interna: perfil alinhado às melhores práticas das posições de ${input.similarJobs[0].title}.`
    );
  }

  return {
    mode: "hybrid_rag_local",
    model: "Copiloto RAG Local (Base Med Mais Saúde)",
    summary,
    description: descriptionLines.join("\n"),
    requirements: reqLines.join("\n"),
    differentials: diffLines.join("\n"),
    suggestedQuestions: [
      {
        question_text:
          input.workModel === "remoto"
            ? "Possui estrutura adequada e disponibilidade para atuar em horário comercial remoto?"
            : `Possui disponibilidade para atuação ${input.workModel} em ${input.city}/${input.state}?`,
        question_type: "yes_no",
        is_required: true,
        is_knockout: true,
        expected_answer: "Sim",
      },
      {
        question_text: `Possui experiência prática prévia em ${input.departmentName} ou no segmento de distribuição/saúde?`,
        question_type: "yes_no",
        is_required: true,
        is_knockout: false,
        expected_answer: "Sim",
      },
      {
        question_text:
          "Qual sua pretensão salarial (ou faixa desejada) e disponibilidade de início?",
        question_type: "text",
        is_required: true,
        is_knockout: false,
      },
    ],
  };
}

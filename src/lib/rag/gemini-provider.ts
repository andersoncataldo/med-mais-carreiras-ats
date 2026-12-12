import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import {
  computeDeterministicAffinity,
  generateLocalJobBlueprint,
  type DeterministicAffinityInput,
  type JobCopilotOutput,
  type RagCandidateAnalysis,
} from "./engine";

const GEMINI_LLM_MODEL = "gemini-4-hydrogen";
const GEMINI_EMBEDDING_MODEL = "gemini-embedding-001";

function getGeminiApiKey(): string | null {
  return process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || null;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

function getClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

/**
 * Gera embedding vetorial (768 dimensões) via Gemini Embedding 001 quando GEMINI_API_KEY está configurada.
 * Retorna null em modo gratuito local (acionando busca híbrida FTS PT-BR + taxonomia).
 */
export async function embedTextWithGemini(text: string): Promise<number[] | null> {
  const client = getClient();
  if (!client || !text.trim()) return null;

  try {
    const res = await client.models.embedContent({
      model: GEMINI_EMBEDDING_MODEL,
      contents: text.slice(0, 6000),
      config: { outputDimensionality: 768 },
    });
    const values = res.embeddings?.[0]?.values;
    if (Array.isArray(values) && values.length === 768) {
      return values;
    }
    return null;
  } catch (err) {
    console.warn("Aviso Gemini Embeddings (fallback para FTS local):", err);
    return null;
  }
}

const geminiAnalysisSchema = z.object({
  affinityScore: z.number().min(0).max(100),
  summary: z.string().min(10).max(900),
  matchedSkills: z.array(z.string()).max(8),
  matchedRequirements: z.array(z.string()).max(6),
  gaps: z.array(z.string()).max(6),
  suggestedQuestions: z.array(z.string()).min(2).max(6),
});

/**
 * Análise RAG + LLM (Gemini 4 Hydrogen via Interactions API com Structured Output)
 * estritamente ancorada nos trechos reais recuperados do candidato.
 * Se GEMINI_API_KEY não estiver ativa ou falhar, faz fallback instantâneo para o motor RAG local.
 */
export async function analyzeCandidateWithRag(
  input: DeterministicAffinityInput
): Promise<RagCandidateAnalysis> {
  const deterministic = computeDeterministicAffinity(input);
  const client = getClient();
  if (!client) {
    return deterministic;
  }

  try {
    const prompt = [
      "Você é um especialista sênior de Recrutamento e Seleção da distribuidora de saúde Med Mais Saúde.",
      "Avalie a aderência do candidato à vaga USANDO APENAS AS EVIDÊNCIAS FORNECIDAS ABAIXO. Nunca invente experiências que não estejam no texto.",
      "Respeite a LGPD Art. 20: forneça análise objetiva, neutra e sem vieses demográficos.",
      "",
      `VAGA: ${input.job.title} (${input.job.departmentName || "Geral"}) — ${input.job.work_model}, ${input.job.location_city}/${input.job.location_state}`,
      `RESUMO DA VAGA: ${input.job.summary}`,
      `REQUISITOS:\n${input.job.requirements}`,
      input.job.differentials ? `DIFERENCIAIS:\n${input.job.differentials}` : "",
      "",
      `CANDIDATO: ${input.candidate.full_name} (${input.candidate.city}/${input.candidate.state})`,
      `RESUMO PROFISSIONAL: ${input.candidate.professional_summary || "Não informado"}`,
      `COMPETÊNCIAS DETECTADAS: ${(input.candidate.extracted_skills || []).join(", ") || "Nenhuma"}`,
      `TRECHO DO CURRÍCULO PDF:\n${(input.candidate.resume_extracted_text || "Não extraído").slice(0, 4500)}`,
      `TRIAGEM AUTOMÁTICA: score=${input.application.screening_score ?? "N/A"}, knockout_passed=${input.application.knockout_passed ?? true}`,
      `RESPOSTAS DA TRIAGEM: ${JSON.stringify(input.application.answers || {})}`,
      "",
      "Retorne JSON estrito em português do Brasil com affinityScore (0-100), summary (2-3 frases objetivas), matchedSkills, matchedRequirements, gaps (lacunas para investigar) e 4-5 suggestedQuestions personalizadas para a entrevista.",
    ].join("\n");

    const interaction = await client.interactions.create({
      model: GEMINI_LLM_MODEL,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            affinityScore: { type: "number" },
            summary: { type: "string" },
            matchedSkills: { type: "array", items: { type: "string" } },
            matchedRequirements: { type: "array", items: { type: "string" } },
            gaps: { type: "array", items: { type: "string" } },
            suggestedQuestions: { type: "array", items: { type: "string" } },
          },
          required: [
            "affinityScore",
            "summary",
            "matchedSkills",
            "matchedRequirements",
            "gaps",
            "suggestedQuestions",
          ],
        },
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) return deterministic;

    const parsed = geminiAnalysisSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) return deterministic;

    return {
      mode: "gemini_llm",
      model: GEMINI_LLM_MODEL,
      affinityScore: Math.round(parsed.data.affinityScore),
      summary: parsed.data.summary,
      matchedSkills: parsed.data.matchedSkills,
      matchedRequirements: parsed.data.matchedRequirements,
      gaps: parsed.data.gaps,
      suggestedQuestions: parsed.data.suggestedQuestions,
      citations: deterministic.citations,
      generatedAt: new Date().toISOString(),
      governanceNote: deterministic.governanceNote,
    };
  } catch (err) {
    console.warn("Aviso Gemini Analysis (fallback para RAG local):", err);
    return deterministic;
  }
}

const geminiJobSchema = z.object({
  summary: z.string().min(20).max(500),
  description: z.string().min(40).max(4000),
  requirements: z.string().min(20).max(3000),
  differentials: z.string().max(2000),
  suggestedQuestions: z
    .array(
      z.object({
        question_text: z.string().min(5).max(300),
        question_type: z.enum(["yes_no", "text", "select"]),
        options: z.array(z.string()).optional(),
        is_required: z.boolean(),
        is_knockout: z.boolean(),
        expected_answer: z.string().optional(),
      })
    )
    .min(1)
    .max(5),
});

export async function generateJobWithCopilot(input: {
  title: string;
  departmentName: string;
  workModel: string;
  employmentType: string;
  city: string;
  state: string;
  similarJobs?: Array<{ title: string; requirements: string; description: string }>;
}): Promise<JobCopilotOutput> {
  const local = generateLocalJobBlueprint(input);
  const client = getClient();
  if (!client) return local;

  try {
    const ragContext = (input.similarJobs || [])
      .slice(0, 3)
      .map(
        (j, idx) =>
          `Exemplo interno ${idx + 1} (${j.title}):\nRequisitos: ${j.requirements.slice(0, 400)}`
      )
      .join("\n\n");

    const prompt = [
      "Você é especialista em Atração de Talentos da distribuidora de saúde Med Mais Saúde.",
      "Crie uma descrição de vaga clara, sóbria, inclusiva e objetiva em português do Brasil (sem exageros de marketing).",
      `Cargo: ${input.title}`,
      `Área: ${input.departmentName}`,
      `Modelo: ${input.workModel} | Regime: ${input.employmentType} | Local: ${input.city}/${input.state}`,
      ragContext ? `\nContexto interno de vagas similares (RAG):\n${ragContext}` : "",
      "\nRetorne JSON com summary, description (em tópicos com '- '), requirements (em tópicos com '- '), differentials (em tópicos com '- ') e 3 suggestedQuestions de triagem.",
    ].join("\n");

    const interaction = await client.interactions.create({
      model: GEMINI_LLM_MODEL,
      input: prompt,
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            summary: { type: "string" },
            description: { type: "string" },
            requirements: { type: "string" },
            differentials: { type: "string" },
            suggestedQuestions: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  question_text: { type: "string" },
                  question_type: { type: "string", enum: ["yes_no", "text", "select"] },
                  is_required: { type: "boolean" },
                  is_knockout: { type: "boolean" },
                  expected_answer: { type: "string" },
                },
                required: ["question_text", "question_type", "is_required", "is_knockout"],
              },
            },
          },
          required: ["summary", "description", "requirements", "differentials", "suggestedQuestions"],
        },
      },
    });

    const rawText = interaction.output_text;
    if (!rawText) return local;
    const parsed = geminiJobSchema.safeParse(JSON.parse(rawText));
    if (!parsed.success) return local;

    return {
      mode: "gemini_llm",
      model: GEMINI_LLM_MODEL,
      ...parsed.data,
    };
  } catch (err) {
    console.warn("Aviso Gemini Job Copilot (fallback local):", err);
    return local;
  }
}

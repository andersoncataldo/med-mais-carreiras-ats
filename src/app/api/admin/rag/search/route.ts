import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { extractSkills, scoreTalentMatch } from "@/lib/rag/engine";
import {
  embedTextWithGemini,
  isGeminiConfigured,
} from "@/lib/rag/gemini-provider";

const searchSchema = z.object({
  query: z.string().trim().min(2, "Digite ao menos 2 caracteres para busca semântica.").max(300),
  stage: z.string().optional(),
  state: z.string().optional(),
  onlyPcd: z.boolean().optional(),
  limit: z.coerce.number().int().min(1).max(30).default(15),
});

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = searchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Consulta inválida." },
        { status: 400 }
      );
    }

    const { query, stage, state, onlyPcd, limit } = parsed.data;
    const supabase = await createClient();

    // 1. Embedding opcional (Gemini Embedding 001 -> pgvector HNSW)
    const queryEmbedding = await embedTextWithGemini(query);
    const embeddingLiteral = queryEmbedding
      ? `[${queryEmbedding.join(",")}]`
      : null;

    // 2. Busca híbrida nativa no PostgreSQL (RRF: FTS PT-BR + pgvector)
    const { data: rpcHits } = await supabase.rpc("hybrid_search_talents", {
      query_text: query,
      query_embedding: embeddingLiteral,
      match_limit: Math.max(limit * 2, 20),
    });

    const rpcScoreMap = new Map<
      string,
      { rrf: number; fts: number; vector: number }
    >();
    if (Array.isArray(rpcHits)) {
      for (const hit of rpcHits as Array<{
        candidate_id: string;
        fts_rank: number;
        vector_similarity: number;
        rrf_score: number;
      }>) {
        rpcScoreMap.set(hit.candidate_id, {
          rrf: Number(hit.rrf_score || 0),
          fts: Number(hit.fts_rank || 0),
          vector: Number(hit.vector_similarity || 0),
        });
      }
    }

    // 3. Recupera candidatos com filtros estruturados para fusão RRF + expansão de sinônimos do domínio
    let candQuery = supabase
      .from("candidates")
      .select(
        `
        id, full_name, email, phone, city, state, is_pcd,
        professional_summary, resume_path, resume_extracted_text, extracted_skills,
        lgpd_retention_until, created_at,
        applications ( id, stage, job:jobs ( title ) )
      `
      )
      .not("email", "like", "%@lgpd.local")
      .order("created_at", { ascending: false })
      .limit(200);

    if (state && state !== "all") {
      candQuery = candQuery.eq("state", state);
    }
    if (onlyPcd) {
      candQuery = candQuery.eq("is_pcd", true);
    }

    const { data: candidates, error } = await candQuery;
    if (error) {
      return NextResponse.json(
        { error: "Erro ao consultar banco de talentos." },
        { status: 500 }
      );
    }

    const ranked = (candidates || [])
      .filter((c) => {
        if (!stage || stage === "all") return true;
        const apps = Array.isArray(c.applications) ? c.applications : [];
        return apps.some((a) => a.stage === stage);
      })
      .map((c) => {
        const rpc = rpcScoreMap.get(c.id);
        const skills =
          c.extracted_skills && c.extracted_skills.length > 0
            ? c.extracted_skills
            : extractSkills(
                `${c.professional_summary || ""} ${c.resume_extracted_text || ""}`
              );
        const semantic = scoreTalentMatch(query, {
          full_name: c.full_name,
          city: c.city,
          state: c.state,
          professional_summary: c.professional_summary,
          resume_extracted_text: c.resume_extracted_text,
          extracted_skills: skills,
        });

        // Fusão híbrida: RRF do Postgres (FTS + Vetor) + Expansão semântica de sinônimos
        const dbSignal = rpc
          ? Math.min(1, rpc.vector * 0.65 + Math.min(1, rpc.fts * 2.5) * 0.35 + rpc.rrf * 15)
          : 0;
        const combined = Math.min(
          0.99,
          Math.max(semantic.score, semantic.score * 0.65 + dbSignal * 0.45)
        );
        const affinityPct = Math.round(combined * 100);

        return {
          candidateId: c.id,
          affinityPct,
          matchedTerms: semantic.matchedTerms,
          detectedSkills: skills.slice(0, 5),
          evidenceSnippet: semantic.evidenceSnippet,
          hasVectorMatch: Boolean(rpc && rpc.vector > 0),
          hasFtsMatch: Boolean(rpc && rpc.fts > 0),
        };
      })
      .filter((item) => item.affinityPct >= 15)
      .sort((a, b) => b.affinityPct - a.affinityPct)
      .slice(0, limit);

    return NextResponse.json({
      mode: queryEmbedding
        ? "hybrid_pgvector_fts"
        : isGeminiConfigured()
          ? "hybrid_fts_taxonomy"
          : "hybrid_fts_local",
      query,
      totalMatches: ranked.length,
      results: ranked,
    });
  } catch (err) {
    console.error("Erro POST /api/admin/rag/search:", err);
    return NextResponse.json(
      { error: "Erro na busca semântica RAG." },
      { status: 500 }
    );
  }
}

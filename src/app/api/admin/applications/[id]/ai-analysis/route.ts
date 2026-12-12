import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { unwrapOne } from "@/lib/utils";
import { logAudit } from "@/lib/audit";
import { extractTextFromPdfBuffer } from "@/lib/rag/pdf-extract";
import { extractSkills } from "@/lib/rag/engine";
import {
  analyzeCandidateWithRag,
  embedTextWithGemini,
} from "@/lib/rag/gemini-provider";
import type { JobQuestion } from "@/lib/types";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const supabase = await createClient();
    const admin = createAdminClient();

    const { data: app, error } = await supabase
      .from("applications")
      .select(
        `
        id, protocol, stage, answers, resume_path, screening_score, knockout_passed,
        candidate:candidates (
          id, full_name, city, state, professional_summary,
          resume_path, resume_extracted_text, extracted_skills, rag_indexed_at
        ),
        job:jobs (
          id, title, location_city, location_state, work_model,
          summary, description, requirements, differentials,
          department:departments ( name ),
          questions:job_questions ( id, job_id, question_text, question_type, options, is_required, is_knockout, expected_answer, sort_order )
        )
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (error || !app) {
      return NextResponse.json(
        { error: "Candidatura não encontrada." },
        { status: 404 }
      );
    }

    const candidate = unwrapOne(app.candidate);
    const job = unwrapOne(app.job);

    if (!candidate || !job) {
      return NextResponse.json(
        { error: "Dados incompletos para análise RAG." },
        { status: 400 }
      );
    }

    let resumeText = candidate.resume_extracted_text || "";
    const effectiveResumePath = app.resume_path || candidate.resume_path;

    // Extrai texto do PDF privado (lazy RAG indexing) se ainda não indexado
    if (!resumeText && effectiveResumePath) {
      try {
        const { data: pdfBlob } = await admin.storage
          .from("resumes")
          .download(effectiveResumePath);
        if (pdfBlob) {
          const buf = Buffer.from(await pdfBlob.arrayBuffer());
          const extracted = extractTextFromPdfBuffer(buf);
          if (extracted.text) {
            resumeText = extracted.text;
          }
        }
      } catch (pdfErr) {
        console.warn("Aviso na extração de PDF para RAG:", pdfErr);
      }
    }

    const combinedCandidateText = [
      candidate.full_name,
      candidate.city,
      candidate.state,
      candidate.professional_summary || "",
      resumeText,
    ]
      .filter(Boolean)
      .join("\n");

    const extractedSkills = Array.from(
      new Set([
        ...(candidate.extracted_skills || []),
        ...extractSkills(combinedCandidateText),
      ])
    );

    // Atualiza índice RAG do candidato (FTS via trigger + embedding opcional pgvector)
    if (!candidate.rag_indexed_at || resumeText !== (candidate.resume_extracted_text || "")) {
      const embedding = await embedTextWithGemini(combinedCandidateText);
      const candUpdate: Record<string, unknown> = {
        resume_extracted_text: resumeText || null,
        extracted_skills: extractedSkills,
        rag_indexed_at: new Date().toISOString(),
      };
      if (embedding) {
        candUpdate.rag_embedding = `[${embedding.join(",")}]`;
      }
      await admin.from("candidates").update(candUpdate).eq("id", candidate.id);
    }

    const deptObj = unwrapOne(job.department);

    const analysis = await analyzeCandidateWithRag({
      job: {
        title: job.title,
        departmentName: deptObj?.name || null,
        location_city: job.location_city,
        location_state: job.location_state,
        work_model: job.work_model,
        summary: job.summary,
        description: job.description,
        requirements: job.requirements,
        differentials: job.differentials,
        questions: (job.questions || []) as JobQuestion[],
      },
      candidate: {
        full_name: candidate.full_name,
        city: candidate.city,
        state: candidate.state,
        professional_summary: candidate.professional_summary,
        resume_extracted_text: resumeText,
        extracted_skills: extractedSkills,
      },
      application: {
        answers: (app.answers || {}) as Record<string, string>,
        screening_score: app.screening_score,
        knockout_passed: app.knockout_passed,
      },
    });

    await supabase
      .from("applications")
      .update({
        ai_affinity_score: analysis.affinityScore,
        ai_analysis: analysis,
        ai_analyzed_at: analysis.generatedAt,
      })
      .eq("id", id);

    await logAudit({
      staff,
      action: "ai.candidate_analyzed",
      entityType: "application",
      entityId: id,
      details: {
        mode: analysis.mode,
        model: analysis.model,
        affinityScore: analysis.affinityScore,
      },
    });

    return NextResponse.json({ analysis });
  } catch (err) {
    console.error("Erro POST /ai-analysis:", err);
    return NextResponse.json(
      { error: "Erro ao executar análise RAG do candidato." },
      { status: 500 }
    );
  }
}

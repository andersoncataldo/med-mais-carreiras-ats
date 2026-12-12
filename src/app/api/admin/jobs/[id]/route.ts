import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { parseDateEndOfDayISO } from "@/lib/utils";

const questionSchema = z.object({
  question_text: z.string().trim().min(3).max(400),
  question_type: z.enum(["text", "yes_no", "select"]).default("text"),
  options: z.array(z.string().trim().min(1)).nullable().optional(),
  is_required: z.boolean().default(true),
  is_knockout: z.boolean().default(false),
  expected_answer: z.string().nullable().optional(),
});

const patchJobSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    department_id: z.string().uuid().optional(),
    location_city: z.string().trim().min(2).max(100).optional(),
    location_state: z.string().trim().length(2).optional(),
    work_model: z.enum(["presencial", "hibrido", "remoto"]).optional(),
    employment_type: z
      .enum(["clt", "pj", "rca", "estagio", "jovem_aprendiz", "temporario"])
      .optional(),
    vacancies_count: z.coerce.number().int().min(1).max(500).optional(),
    salary_min: z.coerce.number().min(0).nullable().optional(),
    salary_max: z.coerce.number().min(0).nullable().optional(),
    show_salary: z.boolean().optional(),
    is_pcd_affirmative: z.boolean().optional(),
    closes_at: z.string().nullable().optional(),
    summary: z.string().trim().min(10).max(500).optional(),
    description: z.string().trim().min(15).optional(),
    requirements: z.string().trim().min(10).optional(),
    differentials: z.string().trim().nullable().optional(),
    benefits: z.string().trim().nullable().optional(),
    status: z.enum(["draft", "published", "paused", "closed"]).optional(),
    questions: z.array(questionSchema).max(20).optional(),
  })
  .refine(
    (d) =>
      d.salary_min === null ||
      d.salary_min === undefined ||
      d.salary_max === null ||
      d.salary_max === undefined ||
      d.salary_max >= d.salary_min,
    { message: "O salário máximo deve ser maior ou igual ao salário mínimo." }
  );

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = patchJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const { questions, ...jobFields } = parsed.data;
    const supabase = await createClient();

    const { data: existingJob } = await supabase
      .from("jobs")
      .select("id, title, published_at, status")
      .eq("id", id)
      .maybeSingle();

    if (!existingJob) {
      return NextResponse.json(
        { error: "Vaga não encontrada." },
        { status: 404 }
      );
    }

    const updatePayload: Record<string, unknown> = { ...jobFields };
    if (jobFields.location_state) {
      updatePayload.location_state = jobFields.location_state.toUpperCase();
    }
    if (jobFields.closes_at !== undefined) {
      updatePayload.closes_at = parseDateEndOfDayISO(jobFields.closes_at);
    }
    // Só define published_at na primeira publicação (preserva idade da vaga / Google for Jobs!)
    if (jobFields.status === "published" && !existingJob.published_at) {
      updatePayload.published_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("jobs")
      .update(updatePayload)
      .eq("id", id);

    if (error) {
      console.error("Erro atualizando vaga:", error);
      return NextResponse.json(
        { error: "Erro ao atualizar vaga." },
        { status: 500 }
      );
    }

    if (questions !== undefined) {
      const { error: delQErr } = await supabase
        .from("job_questions")
        .delete()
        .eq("job_id", id);
      if (delQErr) {
        return NextResponse.json(
          { error: "Vaga salva, mas falhou ao atualizar perguntas de triagem." },
          { status: 500 }
        );
      }
      if (questions.length > 0) {
        const { error: insQErr } = await supabase.from("job_questions").insert(
          questions.map((q, index) => ({
            job_id: id,
            question_text: q.question_text,
            question_type: q.question_type,
            options: q.options ?? null,
            is_required: q.is_required,
            is_knockout: q.is_knockout,
            expected_answer: q.expected_answer || null,
            sort_order: index + 1,
          }))
        );
        if (insQErr) {
          console.error("Erro inserindo perguntas:", insQErr);
          return NextResponse.json(
            { error: "Vaga salva, mas falhou ao gravar novas perguntas de triagem." },
            { status: 500 }
          );
        }
      }
    }

    await logAudit({
      staff,
      action: "job.updated",
      entityType: "job",
      entityId: id,
      details: {
        title: jobFields.title || existingJob.title,
        status: jobFields.status || existingJob.status,
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Erro PATCH /api/admin/jobs/[id]:", err);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem excluir vagas." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const supabase = await createClient();
  const admin = createAdminClient();
  const { data: existing } = await supabase
    .from("jobs")
    .select("title")
    .eq("id", id)
    .maybeSingle();

  // Limpa PDFs de candidaturas exclusivos desta vaga antes da exclusão em cascata
  const { data: appResumes } = await admin
    .from("applications")
    .select("resume_path, candidate:candidates(resume_path)")
    .eq("job_id", id);

  const orphanPaths: string[] = [];
  for (const row of appResumes || []) {
    const cand = Array.isArray(row.candidate) ? row.candidate[0] : row.candidate;
    if (row.resume_path && row.resume_path !== cand?.resume_path) {
      orphanPaths.push(row.resume_path);
    }
  }
  if (orphanPaths.length > 0) {
    await admin.storage.from("resumes").remove(orphanPaths).catch(() => {});
  }

  const { error } = await supabase.from("jobs").delete().eq("id", id);
  if (error) {
    return NextResponse.json(
      { error: "Erro ao excluir vaga." },
      { status: 500 }
    );
  }

  await logAudit({
    staff,
    action: "job.deleted",
    entityType: "job",
    entityId: id,
    details: { title: existing?.title || null },
  });

  return NextResponse.json({ ok: true });
}

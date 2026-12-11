import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const questionSchema = z.object({
  question_text: z.string().trim().min(3),
  question_type: z.enum(["text", "yes_no", "select"]).default("text"),
  options: z.array(z.string()).nullable().optional(),
  is_required: z.boolean().default(true),
  is_knockout: z.boolean().default(false),
  expected_answer: z.string().nullable().optional(),
});

const patchJobSchema = z.object({
  title: z.string().trim().min(3).optional(),
  department_id: z.string().uuid().optional(),
  location_city: z.string().trim().min(2).optional(),
  location_state: z.string().trim().length(2).optional(),
  work_model: z.enum(["presencial", "hibrido", "remoto"]).optional(),
  employment_type: z
    .enum(["clt", "pj", "rca", "estagio", "jovem_aprendiz", "temporario"])
    .optional(),
  vacancies_count: z.coerce.number().int().min(1).optional(),
  salary_min: z.coerce.number().nullable().optional(),
  salary_max: z.coerce.number().nullable().optional(),
  show_salary: z.boolean().optional(),
  is_pcd_affirmative: z.boolean().optional(),
  summary: z.string().trim().min(10).optional(),
  description: z.string().trim().min(15).optional(),
  requirements: z.string().trim().min(10).optional(),
  differentials: z.string().trim().nullable().optional(),
  benefits: z.string().trim().nullable().optional(),
  status: z.enum(["draft", "published", "paused", "closed"]).optional(),
  questions: z.array(questionSchema).optional(),
});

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

    const updatePayload: Record<string, unknown> = { ...jobFields };
    if (jobFields.location_state) {
      updatePayload.location_state = jobFields.location_state.toUpperCase();
    }
    if (jobFields.status === "published") {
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
      await supabase.from("job_questions").delete().eq("job_id", id);
      if (questions.length > 0) {
        await supabase.from("job_questions").insert(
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
      }
    }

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
  const { error } = await supabase.from("jobs").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: "Erro ao excluir vaga." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

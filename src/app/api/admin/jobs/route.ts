import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { parseDateEndOfDayISO, slugify } from "@/lib/utils";

const questionSchema = z.object({
  question_text: z.string().trim().min(3).max(400),
  question_type: z.enum(["text", "yes_no", "select"]).default("text"),
  options: z.array(z.string().trim().min(1)).nullable().optional(),
  is_required: z.boolean().default(true),
  is_knockout: z.boolean().default(false),
  expected_answer: z.string().nullable().optional(),
});

const jobSchema = z
  .object({
    title: z.string().trim().min(3, "Informe o título da vaga.").max(160),
    department_id: z.string().uuid("Selecione a área/departamento."),
    location_city: z.string().trim().min(2, "Informe a cidade.").max(100),
    location_state: z.string().trim().length(2, "Informe a UF."),
    work_model: z.enum(["presencial", "hibrido", "remoto"]),
    employment_type: z.enum([
      "clt",
      "pj",
      "rca",
      "estagio",
      "jovem_aprendiz",
      "temporario",
    ]),
    vacancies_count: z.coerce.number().int().min(1).max(500).default(1),
    salary_min: z.coerce.number().min(0).nullable().optional(),
    salary_max: z.coerce.number().min(0).nullable().optional(),
    show_salary: z.boolean().default(false),
    is_pcd_affirmative: z.boolean().default(false),
    closes_at: z.string().nullable().optional(),
    summary: z.string().trim().min(10, "Escreva um breve resumo da vaga.").max(500),
    description: z.string().trim().min(15, "Descreva as responsabilidades da vaga."),
    requirements: z.string().trim().min(10, "Informe os requisitos da vaga."),
    differentials: z.string().trim().nullable().optional(),
    benefits: z.string().trim().nullable().optional(),
    status: z.enum(["draft", "published", "paused", "closed"]).default("draft"),
    questions: z.array(questionSchema).max(20).default([]),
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

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = jobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const supabase = await createClient();

    const baseSlug = slugify(data.title);
    const uniqueSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const closesAtIso = parseDateEndOfDayISO(data.closes_at);

    const { data: createdJob, error } = await supabase
      .from("jobs")
      .insert({
        slug: uniqueSlug,
        title: data.title,
        department_id: data.department_id,
        location_city: data.location_city,
        location_state: data.location_state.toUpperCase(),
        work_model: data.work_model,
        employment_type: data.employment_type,
        vacancies_count: data.vacancies_count,
        salary_min: data.salary_min || null,
        salary_max: data.salary_max || null,
        show_salary: data.show_salary,
        is_pcd_affirmative: data.is_pcd_affirmative,
        closes_at: closesAtIso,
        summary: data.summary,
        description: data.description,
        requirements: data.requirements,
        differentials: data.differentials || null,
        benefits: data.benefits || null,
        status: data.status,
        published_at:
          data.status === "published" ? new Date().toISOString() : null,
        created_by: staff.id,
      })
      .select("id, slug")
      .single();

    if (error || !createdJob) {
      console.error("Erro criando vaga:", error);
      return NextResponse.json(
        { error: "Erro ao salvar vaga no banco." },
        { status: 500 }
      );
    }

    if (data.questions.length > 0) {
      const questionRows = data.questions.map((q, index) => ({
        job_id: createdJob.id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options ?? null,
        is_required: q.is_required,
        is_knockout: q.is_knockout,
        expected_answer: q.expected_answer || null,
        sort_order: index + 1,
      }));
      const { error: qErr } = await supabase
        .from("job_questions")
        .insert(questionRows);
      if (qErr) {
        console.error("Erro inserindo perguntas na criação da vaga:", qErr);
        return NextResponse.json(
          { error: "Vaga criada, mas houve erro ao salvar perguntas de triagem." },
          { status: 500 }
        );
      }
    }

    await logAudit({
      staff,
      action: "job.created",
      entityType: "job",
      entityId: createdJob.id,
      details: { title: data.title, status: data.status },
    });

    return NextResponse.json(
      { id: createdJob.id, slug: createdJob.slug },
      { status: 201 }
    );
  } catch (err) {
    console.error("Erro POST /api/admin/jobs:", err);
    return NextResponse.json(
      { error: "Erro interno ao criar vaga." },
      { status: 500 }
    );
  }
}

import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/utils";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;
  const supabase = await createClient();

  const { data: source, error: fetchError } = await supabase
    .from("jobs")
    .select("*, questions:job_questions(*)")
    .eq("id", id)
    .maybeSingle();

  if (fetchError || !source) {
    return NextResponse.json(
      { error: "Vaga de origem não encontrada." },
      { status: 404 }
    );
  }

  const newTitle = `${source.title} (Cópia)`;
  const newSlug = `${slugify(source.title)}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: duplicated, error: insertError } = await supabase
    .from("jobs")
    .insert({
      slug: newSlug,
      title: newTitle,
      department_id: source.department_id,
      location_city: source.location_city,
      location_state: source.location_state,
      work_model: source.work_model,
      employment_type: source.employment_type,
      vacancies_count: source.vacancies_count,
      salary_min: source.salary_min,
      salary_max: source.salary_max,
      show_salary: source.show_salary,
      is_pcd_affirmative: source.is_pcd_affirmative,
      summary: source.summary,
      description: source.description,
      requirements: source.requirements,
      differentials: source.differentials,
      benefits: source.benefits,
      status: "draft",
      published_at: null,
      created_by: staff.id,
    })
    .select("*, department:departments(id, name, slug, is_active)")
    .single();

  if (insertError || !duplicated) {
    return NextResponse.json(
      { error: "Não foi possível duplicar a vaga." },
      { status: 500 }
    );
  }

  const questions = (source.questions || []) as {
    question_text: string;
    question_type: string;
    options: string[] | null;
    is_required: boolean;
    is_knockout: boolean;
    expected_answer: string | null;
    sort_order: number;
  }[];

  if (questions.length > 0) {
    await supabase.from("job_questions").insert(
      questions.map((q) => ({
        job_id: duplicated.id,
        question_text: q.question_text,
        question_type: q.question_type,
        options: q.options,
        is_required: q.is_required,
        is_knockout: q.is_knockout,
        expected_answer: q.expected_answer,
        sort_order: q.sort_order,
      }))
    );
  }

  await logAudit({
    staff,
    action: "job.duplicated",
    entityType: "job",
    entityId: duplicated.id,
    details: { sourceId: id, title: newTitle },
  });

  return NextResponse.json(
    { job: { ...duplicated, applications_count: 0 } },
    { status: 201 }
  );
}

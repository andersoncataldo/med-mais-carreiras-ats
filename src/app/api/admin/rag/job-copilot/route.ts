import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { generateJobWithCopilot } from "@/lib/rag/gemini-provider";

const copilotSchema = z.object({
  title: z.string().trim().min(3, "Informe primeiro o título da vaga.").max(140),
  department_id: z.string().uuid().optional().or(z.literal("")),
  work_model: z.enum(["presencial", "hibrido", "remoto"]).default("presencial"),
  employment_type: z
    .enum(["clt", "pj", "rca", "estagio", "jovem_aprendiz", "temporario"])
    .default("clt"),
  location_city: z.string().trim().default("Goiânia"),
  location_state: z.string().trim().default("GO"),
});

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = copilotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    let departmentName = "Geral";
    let similarJobs: Array<{
      title: string;
      requirements: string;
      description: string;
    }> = [];

    if (parsed.data.department_id) {
      const [deptRes, jobsRes] = await Promise.all([
        supabase
          .from("departments")
          .select("name")
          .eq("id", parsed.data.department_id)
          .maybeSingle(),
        supabase
          .from("jobs")
          .select("title, requirements, description")
          .eq("department_id", parsed.data.department_id)
          .eq("is_talent_pool", false)
          .order("created_at", { ascending: false })
          .limit(3),
      ]);
      if (deptRes.data?.name) departmentName = deptRes.data.name;
      if (jobsRes.data) similarJobs = jobsRes.data;
    }

    const blueprint = await generateJobWithCopilot({
      title: parsed.data.title,
      departmentName,
      workModel: parsed.data.work_model,
      employmentType: parsed.data.employment_type,
      city: parsed.data.location_city,
      state: parsed.data.location_state,
      similarJobs,
    });

    return NextResponse.json({ blueprint });
  } catch (err) {
    console.error("Erro POST /api/admin/rag/job-copilot:", err);
    return NextResponse.json(
      { error: "Erro ao gerar rascunho com o Copiloto RAG." },
      { status: 500 }
    );
  }
}

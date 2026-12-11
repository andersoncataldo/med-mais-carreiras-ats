import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/utils";

const deptSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da área.").max(80),
  sort_order: z.coerce.number().int().min(0).default(50),
});

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem gerenciar áreas." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = deptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const slug = slugify(parsed.data.name);
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("departments")
      .insert({
        name: parsed.data.name,
        slug,
        sort_order: parsed.data.sort_order,
        is_active: true,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Já existe uma área com esse nome ou ocorreu um erro." },
        { status: 400 }
      );
    }

    await logAudit({
      staff,
      action: "department.created",
      entityType: "department",
      entityId: data.id,
      details: { name: data.name },
    });

    return NextResponse.json({ department: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

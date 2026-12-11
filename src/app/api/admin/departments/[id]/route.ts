import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/utils";

const patchDeptSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  is_active: z.boolean().optional(),
  sort_order: z.coerce.number().int().min(0).optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem editar áreas." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = patchDeptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const update: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.name) {
      update.slug = slugify(parsed.data.name);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("departments")
      .update(update)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Erro ao atualizar área." },
        { status: 400 }
      );
    }

    await logAudit({
      staff,
      action: "department.updated",
      entityType: "department",
      entityId: id,
      details: update,
    });

    return NextResponse.json({ department: data });
  } catch {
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
      { error: "Apenas administradores podem excluir áreas." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const supabase = await createClient();
  const { error } = await supabase.from("departments").delete().eq("id", id);

  if (error) {
    return NextResponse.json(
      {
        error:
          "Não é possível excluir uma área que já possui vagas vinculadas. Desative-a em vez de excluir.",
      },
      { status: 400 }
    );
  }

  await logAudit({
    staff,
    action: "department.deleted",
    entityType: "department",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}

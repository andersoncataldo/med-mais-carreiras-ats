import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const patchUserSchema = z.object({
  full_name: z.string().trim().min(3).max(140).optional(),
  role: z.enum(["admin", "recruiter"]).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem alterar permissões." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    if (id === staff.id && parsed.data.is_active === false) {
      return NextResponse.json(
        { error: "Você não pode desativar o seu próprio usuário." },
        { status: 400 }
      );
    }

    if (id === staff.id && parsed.data.role && parsed.data.role !== "admin") {
      return NextResponse.json(
        { error: "Você não pode remover a própria permissão de Administrador." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    // Garante que o alvo é um perfil staff existente antes de alterar app_metadata
    const { data: existingProfile } = await admin
      .from("profiles")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (!existingProfile) {
      return NextResponse.json(
        { error: "Usuário da equipe não encontrado." },
        { status: 404 }
      );
    }

    const authPatch: Record<string, unknown> = {};
    if (parsed.data.role) {
      authPatch.app_metadata = { role: parsed.data.role };
    }
    if (parsed.data.is_active === false) {
      authPatch.ban_duration = "876000h";
    } else if (parsed.data.is_active === true) {
      authPatch.ban_duration = "none";
    }

    if (Object.keys(authPatch).length > 0) {
      const { error: authErr } = await admin.auth.admin.updateUserById(
        id,
        authPatch
      );
      if (authErr) {
        return NextResponse.json(
          { error: "Falha ao sincronizar permissões no Supabase Auth." },
          { status: 500 }
        );
      }
      if (parsed.data.is_active === false) {
        await admin.auth.admin.signOut(id).catch(() => {});
      }
    }

    const { data: profile, error } = await admin
      .from("profiles")
      .update(parsed.data)
      .eq("id", id)
      .select("*")
      .single();

    if (error || !profile) {
      return NextResponse.json(
        { error: "Erro ao atualizar perfil." },
        { status: 400 }
      );
    }

    await logAudit({
      staff,
      action: "user.updated",
      entityType: "profile",
      entityId: id,
      details: parsed.data,
    });

    return NextResponse.json({ user: profile });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

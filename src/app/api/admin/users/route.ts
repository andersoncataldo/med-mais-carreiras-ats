import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const createUserSchema = z.object({
  full_name: z.string().trim().min(3, "Informe o nome completo."),
  email: z.string().trim().email("Informe um e-mail corporativo válido."),
  password: z
    .string()
    .min(8, "A senha inicial deve ter pelo menos 8 caracteres."),
  role: z.enum(["admin", "recruiter"]),
});

export async function POST(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem cadastrar usuários." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const email = parsed.data.email.toLowerCase();

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: parsed.data.password,
        email_confirm: true,
        app_metadata: { role: parsed.data.role },
        user_metadata: { full_name: parsed.data.full_name },
      });

    if (createError || !created.user) {
      return NextResponse.json(
        {
          error:
            createError?.message ||
            "Não foi possível criar usuário (e-mail já cadastrado?).",
        },
        { status: 400 }
      );
    }

    const { data: profile, error: profileError } = await admin
      .from("profiles")
      .upsert(
        {
          id: created.user.id,
          full_name: parsed.data.full_name,
          email,
          role: parsed.data.role,
          is_active: true,
        },
        { onConflict: "id" }
      )
      .select("*")
      .single();

    if (profileError) {
      return NextResponse.json(
        { error: "Usuário criado no Auth, mas falha ao salvar perfil." },
        { status: 500 }
      );
    }

    await logAudit({
      staff,
      action: "user.created",
      entityType: "profile",
      entityId: created.user.id,
      details: { email, role: parsed.data.role },
    });

    return NextResponse.json({ user: profile }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

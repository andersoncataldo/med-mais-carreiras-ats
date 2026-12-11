import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  full_name: z.string().trim().min(3, "Informe seu nome completo.").max(140),
  email: z.string().trim().email("Informe um e-mail válido.").max(180),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres.").max(128),
  phone: z.string().trim().min(10, "Informe um WhatsApp/telefone com DDD.").max(24),
  city: z.string().trim().min(2, "Informe sua cidade.").max(100),
  state: z.string().trim().length(2, "Informe a UF (2 letras)."),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`cand-reg:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas em sequência. Aguarde um minuto." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse({
      ...body,
      state: String(body?.state || "").toUpperCase(),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const email = data.email.toLowerCase();
    const admin = createAdminClient();

    // Verifica se já existe um cadastro prévio de candidato com este e-mail.
    // Por segurança (anti-account-takeover), nunca vinculamos nem sobrescrevemos
    // um cadastro prévio sem confirmação real do e-mail pelo titular!
    const { data: existingCandidate } = await admin
      .from("candidates")
      .select("id, auth_user_id")
      .eq("email", email)
      .maybeSingle();

    if (existingCandidate?.auth_user_id) {
      return NextResponse.json(
        {
          error:
            "Este e-mail já possui uma conta cadastrada. Faça login na aba Entrar.",
        },
        { status: 409 }
      );
    }

    const requiresEmailVerification = Boolean(existingCandidate);

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: !requiresEmailVerification,
        app_metadata: { role: "candidate" },
        user_metadata: { full_name: data.full_name },
      });

    if (createError || !created.user) {
      const msg = createError?.message?.toLowerCase().includes("already")
        ? "Este e-mail já possui uma conta cadastrada. Faça login na aba Entrar."
        : createError?.message || "Não foi possível criar sua conta.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const userId = created.user.id;

    const { error: profileError } = await admin.from("profiles").upsert(
      {
        id: userId,
        full_name: data.full_name,
        email,
        role: "candidate",
        is_active: true,
      },
      { onConflict: "id" }
    );

    if (profileError) {
      console.error("Erro salvando perfil candidato:", profileError);
    }

    if (requiresEmailVerification) {
      // Dispara link de confirmação real via Supabase Auth (Mailpit local / SMTP prod)
      const supabase = await createClient();
      await supabase.auth.resend({ type: "signup", email }).catch(() => {});

      return NextResponse.json(
        {
          ok: true,
          requiresConfirmation: true,
          message:
            "Encontramos candidaturas anteriores com este e-mail. Por segurança, confirme o link enviado para sua caixa de entrada antes de entrar.",
        },
        { status: 201 }
      );
    }

    const { error: candError } = await admin.from("candidates").insert({
      auth_user_id: userId,
      full_name: data.full_name,
      email,
      phone: data.phone.replace(/\D/g, ""),
      city: data.city,
      state: data.state,
    });

    if (candError) {
      console.error("Erro criando candidato:", candError);
      return NextResponse.json(
        { error: "Conta criada, mas houve erro ao inicializar o perfil." },
        { status: 500 }
      );
    }

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: data.password,
    });

    if (signInError) {
      return NextResponse.json(
        { error: "Conta criada. Faça login com seu e-mail e senha." },
        { status: 201 }
      );
    }

    return NextResponse.json({ ok: true, email }, { status: 201 });
  } catch (err) {
    console.error("Erro POST /api/candidate/register:", err);
    return NextResponse.json(
      { error: "Erro interno ao criar conta." },
      { status: 500 }
    );
  }
}

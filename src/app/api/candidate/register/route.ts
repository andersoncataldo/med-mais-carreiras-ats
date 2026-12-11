import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const registerSchema = z.object({
  full_name: z.string().trim().min(3, "Informe seu nome completo."),
  email: z.string().trim().email("Informe um e-mail válido."),
  password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
  phone: z.string().trim().min(10, "Informe um WhatsApp/telefone com DDD."),
  city: z.string().trim().min(2, "Informe sua cidade."),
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

    const { data: created, error: createError } =
      await admin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        app_metadata: { role: "candidate" },
        user_metadata: { full_name: data.full_name },
      });

    if (createError || !created.user) {
      const msg =
        createError?.message?.toLowerCase().includes("already")
          ? "Este e-mail já possui uma conta cadastrada. Faça login na aba Entrar."
          : createError?.message || "Não foi possível criar sua conta.";
      return NextResponse.json({ error: msg }, { status: 400 });
    }

    const userId = created.user.id;

    await admin.from("profiles").upsert(
      {
        id: userId,
        full_name: data.full_name,
        email,
        role: "candidate",
        is_active: true,
      },
      { onConflict: "id" }
    );

    // Vincula automaticamente eventuais candidaturas anteriores feitas com o mesmo e-mail
    await admin.from("candidates").upsert(
      {
        auth_user_id: userId,
        full_name: data.full_name,
        email,
        phone: data.phone.replace(/\D/g, ""),
        city: data.city,
        state: data.state,
      },
      { onConflict: "email" }
    );

    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: data.password,
    });

    if (signInError) {
      return NextResponse.json(
        { error: "Conta criada, mas falhou ao iniciar sessão. Faça login." },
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

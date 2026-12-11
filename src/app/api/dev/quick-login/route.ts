import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";

const quickLoginSchema = z.object({
  role: z.enum(["admin", "recruiter"]),
});

const DEV_PASSWORD = process.env.DEV_LOGIN_PASSWORD || "";

const DEV_ACCOUNTS = {
  admin: {
    email: "admin@dmmsaude.com.br",
    password: DEV_PASSWORD,
    fullName: "Admin Med Mais (Dev)",
    role: "admin" as const,
  },
  recruiter: {
    email: "rh@dmmsaude.com.br",
    password: DEV_PASSWORD,
    fullName: "Recrutador RH (Dev)",
    role: "recruiter" as const,
  },
};

export async function POST(request: Request) {
  if (!brand.enableDevLogin) {
    return NextResponse.json(
      { error: "Acesso rÃ¡pido de desenvolvimento desabilitado." },
      { status: 403 }
    );
  }

  if (DEV_PASSWORD.length < 8) {
    return NextResponse.json(
      { error: "Defina DEV_LOGIN_PASSWORD (m\u00edn. 8 caracteres) no .env.local para usar o acesso r\u00e1pido." },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const parsed = quickLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Perfil invÃ¡lido." }, { status: 400 });
    }

    const account = DEV_ACCOUNTS[parsed.data.role];
    const admin = createAdminClient();

    // Garante que o usuÃ¡rio real existe no Supabase Auth com app_metadata.role
    const { data: usersList } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 100,
    });
    let userId = usersList?.users?.find(
      (u) => u.email?.toLowerCase() === account.email
    )?.id;

    if (!userId) {
      const { data: created, error: createError } =
        await admin.auth.admin.createUser({
          email: account.email,
          password: account.password,
          email_confirm: true,
          app_metadata: { role: account.role },
          user_metadata: { full_name: account.fullName },
        });
      if (createError || !created.user) {
        console.error("Erro criando usuÃ¡rio dev:", createError);
        return NextResponse.json(
          {
            error:
              "NÃ£o foi possÃ­vel inicializar o usuÃ¡rio de teste no Supabase local. Verifique se o Docker/Supabase estÃ¡ rodando (`npm run db:start`).",
          },
          { status: 500 }
        );
      }
      userId = created.user.id;
    } else {
      await admin.auth.admin.updateUserById(userId, {
        password: account.password,
        email_confirm: true,
        app_metadata: { role: account.role },
        user_metadata: { full_name: account.fullName },
      });
    }

    await admin.from("profiles").upsert(
      {
        id: userId,
        full_name: account.fullName,
        email: account.email,
        role: account.role,
        is_active: true,
      },
      { onConflict: "id" }
    );

    // Autentica de verdade via SSR client para gravar cookies de sessÃ£o
    const supabase = await createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: account.email,
      password: account.password,
    });

    if (signInError) {
      console.error("Erro signIn dev:", signInError);
      return NextResponse.json(
        { error: "Falha ao criar sessÃ£o de teste." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      role: account.role,
      email: account.email,
    });
  } catch (err) {
    console.error("Erro POST /api/dev/quick-login:", err);
    return NextResponse.json(
      {
        error:
          "Erro ao conectar ao Supabase local. Verifique se o Docker Desktop estÃ¡ aberto e rode `npm run db:start`.",
      },
      { status: 500 }
    );
  }
}


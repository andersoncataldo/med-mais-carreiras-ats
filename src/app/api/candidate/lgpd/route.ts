import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`cand-lgpd-get:${ip}`, 10, 60_000).allowed) {
    return NextResponse.json({ error: "Muitas solicitações." }, { status: 429 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { data: candidate } = await admin
    .from("candidates")
    .select(
      `
      full_name, email, phone, city, state, linkedin_url,
      professional_summary, is_pcd, resume_filename, lgpd_consent_at, lgpd_retention_until,
      applications (
        protocol, stage, answers, candidate_feedback, created_at,
        job:jobs ( title, location_city, location_state )
      )
    `
    )
    .eq("auth_user_id", user.id)
    .maybeSingle();

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    titular: candidate || { email: user.email },
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`cand-lgpd-post:${ip}`, 5, 60_000).allowed) {
    return NextResponse.json({ error: "Muitas solicitações." }, { status: 429 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const email = user.email.toLowerCase();
  const admin = createAdminClient();

  const { data: existingPending } = await admin
    .from("lgpd_requests")
    .select("id")
    .eq("candidate_email", email)
    .eq("request_type", "deletion")
    .eq("status", "pending")
    .maybeSingle();

  if (existingPending) {
    return NextResponse.json(
      {
        message:
          "Você já possui uma solicitação de exclusão em andamento junto à nossa equipe de privacidade.",
      },
      { status: 200 }
    );
  }

  const { error } = await admin.from("lgpd_requests").insert({
    candidate_email: email,
    request_type: "deletion",
    notes:
      "Solicitação direta realizada pelo titular autenticado na Área do Candidato.",
  });

  if (error) {
    return NextResponse.json(
      { error: "Não foi possível registrar o pedido." },
      { status: 500 }
    );
  }

  return NextResponse.json(
    {
      message:
        "Solicitação de exclusão registrada. Nossa equipe de privacidade processará seu pedido dentro do prazo da LGPD.",
    },
    { status: 201 }
  );
}

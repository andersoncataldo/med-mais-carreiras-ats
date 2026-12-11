import { NextResponse } from "next/server";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function GET() {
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
    .ilike("email", user.email.toLowerCase())
    .maybeSingle();

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    titular: candidate || { email: user.email },
  });
}

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const admin = createAdminClient();
  const { error } = await admin.from("lgpd_requests").insert({
    candidate_email: user.email.toLowerCase(),
    request_type: "deletion",
    notes: "Solicitação direta realizada pelo titular autenticado na Área do Candidato.",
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

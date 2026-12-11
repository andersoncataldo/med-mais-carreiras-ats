import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`track:${ip}`, 30, 60_000).allowed) {
    return NextResponse.json(
      { error: "Muitas consultas em sequência. Aguarde um instante." },
      { status: 429 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const protocol = (searchParams.get("protocol") || "").trim().toUpperCase();
    const email = (searchParams.get("email") || "").trim().toLowerCase();

    if (!protocol || !email) {
      return NextResponse.json(
        {
          error:
            "Informe o código de protocolo e o e-mail utilizado na candidatura.",
        },
        { status: 400 }
      );
    }

    const admin = createAdminClient();

    const { data, error } = await admin
      .from("applications")
      .select(
        `
        id,
        protocol,
        stage,
        candidate_feedback,
        keep_in_talent_pool,
        created_at,
        updated_at,
        job:jobs (
          title,
          slug,
          location_city,
          location_state,
          department:departments ( name )
        ),
        candidate:candidates!inner (
          id,
          full_name,
          email
        ),
        events:application_events (
          event_type,
          to_stage,
          created_at
        ),
        offer:job_offers (
          token,
          status,
          start_date
        )
      `
      )
      .eq("protocol", protocol)
      .ilike("candidate.email", email)
      .maybeSingle();

    if (error) {
      console.error("Erro consulta protocolo:", error);
      return NextResponse.json(
        { error: "Erro ao consultar protocolo." },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json(
        {
          error:
            "Nenhuma candidatura encontrada com esse protocolo e e-mail. Verifique os dados informados.",
        },
        { status: 404 }
      );
    }

    const candidateObj = Array.isArray(data.candidate)
      ? data.candidate[0]
      : data.candidate;
    const firstName = candidateObj?.full_name?.split(" ")[0] || "Candidato(a)";
    const offerObj = Array.isArray(data.offer)
      ? data.offer[0] || null
      : data.offer || null;

    // Lista também outras candidaturas do mesmo titular já autenticado pelo par protocolo+email
    let otherApplications: {
      protocol: string;
      stage: string;
      created_at: string;
      jobTitle: string;
    }[] = [];

    if (candidateObj?.id) {
      const { data: others } = await admin
        .from("applications")
        .select("protocol, stage, created_at, job:jobs(title)")
        .eq("candidate_id", candidateObj.id)
        .neq("protocol", protocol)
        .order("created_at", { ascending: false });

      otherApplications = (others || []).map((o) => {
        const j = Array.isArray(o.job) ? o.job[0] : o.job;
        return {
          protocol: o.protocol,
          stage: o.stage,
          created_at: o.created_at,
          jobTitle: j?.title || "Vaga",
        };
      });
    }

    return NextResponse.json({
      protocol: data.protocol,
      firstName,
      stage: data.stage,
      candidate_feedback: data.candidate_feedback,
      keep_in_talent_pool: data.keep_in_talent_pool,
      offer: offerObj,
      otherApplications,
      created_at: data.created_at,
      updated_at: data.updated_at,
      job: data.job,
      events: (data.events || []).sort(
        (a: { created_at: string }, b: { created_at: string }) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      ),
    });
  } catch (err) {
    console.error("Erro GET /api/public/track:", err);
    return NextResponse.json(
      { error: "Erro interno ao consultar candidatura." },
      { status: 500 }
    );
  }
}

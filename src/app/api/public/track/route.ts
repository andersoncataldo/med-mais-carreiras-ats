import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { unwrapOne } from "@/lib/utils";

const trackQuerySchema = z.object({
  protocol: z
    .string()
    .trim()
    .min(6, "Informe um código de protocolo válido.")
    .max(40),
  email: z.string().trim().email("Informe um e-mail válido."),
});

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
    const parsed = trackQuerySchema.safeParse({
      protocol: searchParams.get("protocol") || "",
      email: searchParams.get("email") || "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ||
            "Informe o código de protocolo e o e-mail utilizado na candidatura.",
        },
        { status: 400 }
      );
    }

    const protocol = parsed.data.protocol.toUpperCase();
    const email = parsed.data.email.toLowerCase();
    const admin = createAdminClient();

    // Consulta exata por protocolo + e-mail normalizado (nunca usar ILIKE com entrada do usuário!)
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
      .eq("candidate.email", email)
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

    const candidateObj = unwrapOne(data.candidate);
    const firstName = candidateObj?.full_name?.split(" ")[0] || "Candidato(a)";
    const offerObj = unwrapOne(data.offer);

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
        .order("created_at", { ascending: false })
        .limit(20);

      otherApplications = (others || []).map((o) => {
        const j = unwrapOne(o.job);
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

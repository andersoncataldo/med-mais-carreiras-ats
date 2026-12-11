import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;
  const admin = createAdminClient();

  const { data: offer, error } = await admin
    .from("job_offers")
    .select(
      `
      id, token, salary_amount, employment_type, work_schedule,
      start_date, benefits_summary, welcome_message, expires_at,
      status, candidate_response_notes, onboarding_checklist, responded_at,
      application:applications (
        id, protocol, stage,
        candidate:candidates ( full_name, email ),
        job:jobs ( title, location_city, location_state, work_model, department:departments ( name ) )
      )
    `
    )
    .eq("token", token)
    .maybeSingle();

  if (error || !offer) {
    return NextResponse.json(
      { error: "Carta proposta não encontrada ou link inválido." },
      { status: 404 }
    );
  }

  return NextResponse.json({ offer });
}

const respondSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("accept"),
    notes: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("decline"),
    notes: z.string().trim().max(1000).optional(),
  }),
  z.object({
    action: z.literal("checklist"),
    checklist: z.array(
      z.object({
        id: z.string(),
        label: z.string(),
        done: z.boolean(),
      })
    ),
  }),
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`offer:${ip}`, 30, 60_000).allowed) {
    return NextResponse.json(
      { error: "Muitas requisições. Aguarde um instante." },
      { status: 429 }
    );
  }

  try {
    const { token } = await params;
    const body = await request.json();
    const parsed = respondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Ação inválida." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: offer } = await admin
      .from("job_offers")
      .select("id, application_id, status, application:applications(id, stage, candidate:candidates(full_name))")
      .eq("token", token)
      .maybeSingle();

    if (!offer) {
      return NextResponse.json(
        { error: "Proposta não encontrada." },
        { status: 404 }
      );
    }

    if (parsed.data.action === "checklist") {
      await admin
        .from("job_offers")
        .update({ onboarding_checklist: parsed.data.checklist })
        .eq("id", offer.id);
      return NextResponse.json({ ok: true });
    }

    const appObj = Array.isArray(offer.application)
      ? offer.application[0]
      : offer.application;
    const candObj = appObj?.candidate
      ? Array.isArray(appObj.candidate)
        ? appObj.candidate[0]
        : appObj.candidate
      : null;
    const actorName = candObj?.full_name || "Candidato(a)";

    if (parsed.data.action === "accept") {
      const nowIso = new Date().toISOString();
      await admin
        .from("job_offers")
        .update({
          status: "accepted",
          responded_at: nowIso,
          candidate_response_notes: parsed.data.notes || null,
        })
        .eq("id", offer.id);

      await admin
        .from("applications")
        .update({
          stage: "contratado",
          hired_at: nowIso,
          candidate_feedback:
            "Parabéns! Sua Carta Proposta foi aceita e você já está na etapa de Admissão / Onboarding.",
        })
        .eq("id", offer.application_id);

      await admin.from("application_events").insert({
        application_id: offer.application_id,
        actor_name: actorName,
        event_type: "offer_accepted",
        from_stage: appObj?.stage || "proposta",
        to_stage: "contratado",
      });

      return NextResponse.json({ ok: true, status: "accepted" });
    }

    // decline
    await admin
      .from("job_offers")
      .update({
        status: "declined",
        responded_at: new Date().toISOString(),
        candidate_response_notes: parsed.data.notes || null,
      })
      .eq("id", offer.id);

    await admin.from("application_events").insert({
      application_id: offer.application_id,
      actor_name: actorName,
      event_type: "offer_declined",
      from_stage: appObj?.stage || "proposta",
      to_stage: appObj?.stage || "proposta",
      metadata: { reason: parsed.data.notes || null },
    });

    return NextResponse.json({ ok: true, status: "declined" });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { unwrapOne } from "@/lib/utils";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`offer-get:${ip}`, 40, 60_000).allowed) {
    return NextResponse.json(
      { error: "Muitas consultas em sequência. Aguarde um instante." },
      { status: 429 }
    );
  }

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

  // Marca automaticamente como expirada se o prazo passou sem resposta
  if (
    offer.status === "sent" &&
    offer.expires_at &&
    new Date(offer.expires_at).getTime() < Date.now()
  ) {
    await admin
      .from("job_offers")
      .update({ status: "expired" })
      .eq("id", offer.id);
    offer.status = "expired";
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
    checklist: z
      .array(
        z.object({
          id: z.string().max(64),
          label: z.string().max(200),
          done: z.boolean(),
        })
      )
      .max(20),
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
      .select(
        "id, application_id, status, expires_at, application:applications(id, stage, candidate:candidates(full_name, email))"
      )
      .eq("token", token)
      .maybeSingle();

    if (!offer) {
      return NextResponse.json(
        { error: "Proposta não encontrada." },
        { status: 404 }
      );
    }

    if (parsed.data.action === "checklist") {
      if (offer.status !== "accepted") {
        return NextResponse.json(
          { error: "O checklist admissional só fica disponível após o aceite da proposta." },
          { status: 400 }
        );
      }
      const { error: clErr } = await admin
        .from("job_offers")
        .update({ onboarding_checklist: parsed.data.checklist })
        .eq("id", offer.id);
      if (clErr) {
        return NextResponse.json(
          { error: "Erro ao salvar checklist." },
          { status: 500 }
        );
      }
      return NextResponse.json({ ok: true });
    }

    // Validação rigorosa de máquina de estados para accept/decline
    if (offer.status !== "sent") {
      return NextResponse.json(
        { error: "Esta proposta já foi respondida ou não está mais ativa." },
        { status: 409 }
      );
    }

    if (offer.expires_at && new Date(offer.expires_at).getTime() < Date.now()) {
      await admin
        .from("job_offers")
        .update({ status: "expired" })
        .eq("id", offer.id);
      return NextResponse.json(
        {
          error:
            "O prazo desta proposta expirou. Entre em contato com o RH para renovação.",
        },
        { status: 410 }
      );
    }

    const appObj = unwrapOne(offer.application);
    const candObj = appObj ? unwrapOne(appObj.candidate) : null;
    const actorName = candObj?.full_name || "Candidato(a)";

    if (parsed.data.action === "accept") {
      const nowIso = new Date().toISOString();
      const { error: offerUpdErr } = await admin
        .from("job_offers")
        .update({
          status: "accepted",
          responded_at: nowIso,
          candidate_response_notes: parsed.data.notes || null,
        })
        .eq("id", offer.id)
        .eq("status", "sent");

      if (offerUpdErr) {
        return NextResponse.json(
          { error: "Erro ao registrar aceite da proposta." },
          { status: 500 }
        );
      }

      const { error: appUpdErr } = await admin
        .from("applications")
        .update({
          stage: "contratado",
          hired_at: nowIso,
          closed_at: nowIso,
          candidate_feedback:
            "Parabéns! Sua Carta Proposta foi aceita e você já está na etapa de Admissão / Onboarding.",
        })
        .eq("id", offer.application_id);

      if (appUpdErr) {
        return NextResponse.json(
          { error: "Aceite salvo, mas houve erro ao atualizar a candidatura." },
          { status: 500 }
        );
      }

      await admin.from("application_events").insert({
        application_id: offer.application_id,
        actor_name: actorName,
        event_type: "offer_accepted",
        from_stage: appObj?.stage || "proposta",
        to_stage: "contratado",
      });

      await logAudit({
        actorName,
        actorEmail: candObj?.email || undefined,
        action: "offer.accepted",
        entityType: "application",
        entityId: offer.application_id,
        details: { offerId: offer.id },
      });

      return NextResponse.json({ ok: true, status: "accepted" });
    }

    // decline
    const { error: decErr } = await admin
      .from("job_offers")
      .update({
        status: "declined",
        responded_at: new Date().toISOString(),
        candidate_response_notes: parsed.data.notes || null,
      })
      .eq("id", offer.id)
      .eq("status", "sent");

    if (decErr) {
      return NextResponse.json(
        { error: "Erro ao registrar resposta." },
        { status: 500 }
      );
    }

    await admin.from("application_events").insert({
      application_id: offer.application_id,
      actor_name: actorName,
      event_type: "offer_declined",
      from_stage: appObj?.stage || "proposta",
      to_stage: appObj?.stage || "proposta",
      metadata: { reason: parsed.data.notes || null },
    });

    await logAudit({
      actorName,
      actorEmail: candObj?.email || undefined,
      action: "offer.declined",
      entityType: "application",
      entityId: offer.application_id,
      details: { offerId: offer.id },
    });

    return NextResponse.json({ ok: true, status: "declined" });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import crypto from "crypto";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendCorporateEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { brand } from "@/lib/brand";

const offerSchema = z.object({
  salary_amount: z.coerce.number().positive("Informe o valor da remuneração."),
  employment_type: z.enum([
    "clt",
    "pj",
    "rca",
    "estagio",
    "jovem_aprendiz",
    "temporario",
  ]),
  work_schedule: z.string().trim().min(3, "Informe a jornada/horário.").max(200),
  start_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data prevista de início (AAAA-MM-DD)."),
  benefits_summary: z.string().trim().min(3, "Informe os benefícios."),
  welcome_message: z.string().trim().max(2000).optional(),
  send_email: z.boolean().default(true),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const { id } = await params;
    const body = await request.json();
    const parsed = offerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    const { data: app } = await supabase
      .from("applications")
      .select(
        `
        id, protocol, stage,
        candidate:candidates ( full_name, email ),
        job:jobs ( title )
      `
      )
      .eq("id", id)
      .maybeSingle();

    if (!app) {
      return NextResponse.json(
        { error: "Candidatura não encontrada." },
        { status: 404 }
      );
    }

    const { data: existingOffer } = await supabase
      .from("job_offers")
      .select("id, token, status")
      .eq("application_id", id)
      .maybeSingle();

    if (existingOffer?.status === "accepted" || app.stage === "contratado") {
      return NextResponse.json(
        {
          error:
            "Esta proposta já foi aceita pelo candidato. Não é possível reemiti-la para preservar o checklist admissional.",
        },
        { status: 409 }
      );
    }

    const token =
      existingOffer?.token || crypto.randomBytes(16).toString("hex");
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);

    const { data: offer, error: offerError } = await supabase
      .from("job_offers")
      .upsert(
        {
          application_id: id,
          token,
          created_by: staff.id,
          salary_amount: parsed.data.salary_amount,
          employment_type: parsed.data.employment_type,
          work_schedule: parsed.data.work_schedule,
          start_date: parsed.data.start_date,
          benefits_summary: parsed.data.benefits_summary,
          welcome_message: parsed.data.welcome_message || null,
          expires_at: expiresAt.toISOString(),
          responded_at: null,
          candidate_response_notes: null,
          status: "sent",
        },
        { onConflict: "application_id" }
      )
      .select("*")
      .single();

    if (offerError || !offer) {
      console.error("Erro salvando job_offer:", offerError);
      return NextResponse.json(
        { error: "Não foi possível gerar a carta proposta." },
        { status: 500 }
      );
    }

    if (app.stage !== "proposta") {
      await supabase
        .from("applications")
        .update({
          stage: "proposta",
          rejection_reason: null,
          candidate_feedback: null,
          closed_at: null,
        })
        .eq("id", id);

      await supabase.from("application_events").insert({
        application_id: id,
        actor_id: staff.id,
        actor_name: staff.full_name,
        event_type: "offer_sent",
        from_stage: app.stage,
        to_stage: "proposta",
      });
    } else {
      await supabase.from("application_events").insert({
        application_id: id,
        actor_id: staff.id,
        actor_name: staff.full_name,
        event_type: "offer_sent",
        from_stage: app.stage,
        to_stage: app.stage,
      });
    }

    const cand = app.candidate
      ? Array.isArray(app.candidate)
        ? app.candidate[0]
        : app.candidate
      : null;
    const job = app.job
      ? Array.isArray(app.job)
        ? app.job[0]
        : app.job
      : null;

    const offerUrl = `${brand.appUrl}/proposta/${offer.token}`;
    let emailSent = false;

    if (parsed.data.send_email && cand?.email) {
      try {
        await sendCorporateEmail({
          to: cand.email,
          subject: `Carta Proposta Oficial — ${job?.title || "Vaga"} | ${brand.companyName}`,
          text: `Olá ${cand.full_name.split(" ")[0]}!\n\nTemos uma excelente notícia: você foi selecionado(a) para receber nossa Carta Proposta Oficial para a posição de ${job?.title || "nossa equipe"} na ${brand.companyName} (${app.protocol}).\n\nAcesse sua proposta digital, confira todos os detalhes e registre seu aceite pelo link seguro abaixo:\n${offerUrl}\n\nParabéns pela conquista!\nEquipe de Pessoas & Cultura — ${brand.legalName}`,
        });
        emailSent = true;
      } catch (mailErr) {
        console.error("Aviso: falha envio SMTP da proposta:", mailErr);
      }
    }

    await logAudit({
      staff,
      action: "offer.sent",
      entityType: "application",
      entityId: id,
      details: { offerId: offer.id, salary: offer.salary_amount, emailSent },
    });

    return NextResponse.json({ offer, offerUrl, emailSent }, { status: 201 });
  } catch (err) {
    console.error("Erro POST /offer:", err);
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

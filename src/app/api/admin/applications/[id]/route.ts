import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendCorporateEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { brand } from "@/lib/brand";

const updateAppSchema = z.object({
  stage: z
    .enum([
      "inscrito",
      "triagem",
      "entrevista_rh",
      "entrevista_gestor",
      "proposta",
      "contratado",
      "banco_talentos",
      "reprovado",
    ])
    .optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  rejection_reason: z.string().trim().max(120).nullable().optional(),
  candidate_feedback: z.string().trim().max(2000).nullable().optional(),
  keep_in_talent_pool: z.boolean().optional(),
  send_feedback_email: z.boolean().optional(),
});

export async function PATCH(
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
    const parsed = updateAppSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos." }, { status: 400 });
    }

    const supabase = await createClient();

    const { data: current, error: fetchError } = await supabase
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

    if (fetchError || !current) {
      return NextResponse.json(
        { error: "Candidatura não encontrada." },
        { status: 404 }
      );
    }

    const nowIso = new Date().toISOString();
    const updatePayload: Record<string, unknown> = {};

    if (parsed.data.stage !== undefined) {
      updatePayload.stage = parsed.data.stage;
      if (parsed.data.stage === "contratado") {
        updatePayload.hired_at = nowIso;
        updatePayload.closed_at = nowIso;
      } else if (
        parsed.data.stage === "reprovado" ||
        parsed.data.stage === "banco_talentos"
      ) {
        updatePayload.hired_at = null;
        updatePayload.closed_at = nowIso;
      } else {
        // Voltou para etapa ativa: limpa datas terminais e eventual motivo/feedback de reprovação anterior
        updatePayload.hired_at = null;
        updatePayload.closed_at = null;
        if (parsed.data.rejection_reason === undefined) {
          updatePayload.rejection_reason = null;
        }
        if (parsed.data.candidate_feedback === undefined) {
          updatePayload.candidate_feedback = null;
        }
      }
    }
    if (parsed.data.rating !== undefined) {
      updatePayload.rating = parsed.data.rating;
    }
    if (parsed.data.rejection_reason !== undefined) {
      updatePayload.rejection_reason = parsed.data.rejection_reason;
    }
    if (parsed.data.candidate_feedback !== undefined) {
      updatePayload.candidate_feedback = parsed.data.candidate_feedback;
    }
    if (parsed.data.keep_in_talent_pool !== undefined) {
      updatePayload.keep_in_talent_pool = parsed.data.keep_in_talent_pool;
    }

    const { error: updateError } = await supabase
      .from("applications")
      .update(updatePayload)
      .eq("id", id);

    if (updateError) {
      return NextResponse.json(
        { error: "Erro ao atualizar candidatura." },
        { status: 500 }
      );
    }

    // Revoga proposta em aberto se o candidato foi reprovado ou movido para Banco de Talentos
    if (
      parsed.data.stage === "reprovado" ||
      parsed.data.stage === "banco_talentos"
    ) {
      await supabase
        .from("job_offers")
        .update({ status: "expired" })
        .eq("application_id", id)
        .eq("status", "sent");
    }

    if (parsed.data.stage && parsed.data.stage !== current.stage) {
      await supabase.from("application_events").insert({
        application_id: id,
        actor_id: staff.id,
        actor_name: staff.full_name,
        event_type:
          parsed.data.stage === "reprovado"
            ? "closed_rejected"
            : parsed.data.stage === "contratado"
              ? "closed_hired"
              : "stage_changed",
        from_stage: current.stage,
        to_stage: parsed.data.stage,
        metadata: parsed.data.rejection_reason
          ? { rejection_reason: parsed.data.rejection_reason }
          : null,
      });

      await logAudit({
        staff,
        action: "application.stage_changed",
        entityType: "application",
        entityId: id,
        details: {
          from: current.stage,
          to: parsed.data.stage,
          rejection_reason: parsed.data.rejection_reason || undefined,
        },
      });
    }

    // Disparo opcional de e-mail de feedback humanizado ao candidato
    let emailSent = false;
    const cand = current.candidate
      ? Array.isArray(current.candidate)
        ? current.candidate[0]
        : current.candidate
      : null;
    const job = current.job
      ? Array.isArray(current.job)
        ? current.job[0]
        : current.job
      : null;

    if (
      parsed.data.send_feedback_email &&
      parsed.data.candidate_feedback &&
      cand?.email
    ) {
      try {
        await sendCorporateEmail({
          to: cand.email,
          subject: `Atualização do Processo Seletivo — ${job?.title || "Vaga"} (${current.protocol})`,
          text: `${parsed.data.candidate_feedback}\n\nAcompanhe todos os detalhes pelo portal:\n${brand.appUrl}/acompanhar?protocolo=${encodeURIComponent(current.protocol)}&email=${encodeURIComponent(cand.email)}`,
        });
        emailSent = true;
      } catch (err) {
        console.error("Aviso: falha ao enviar e-mail de feedback:", err);
      }
    }

    return NextResponse.json({ ok: true, emailSent });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

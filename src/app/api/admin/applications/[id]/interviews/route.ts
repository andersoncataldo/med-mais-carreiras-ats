import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildInterviewIcs, sendCorporateEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { brand } from "@/lib/brand";
import { formatDateTimeBR, unwrapOne } from "@/lib/utils";

const interviewSchema = z.object({
  interviewer_name: z.string().trim().min(2, "Informe o entrevistador.").max(120),
  scheduled_at: z
    .string()
    .min(10, "Informe data e horário.")
    .refine((v) => !Number.isNaN(Date.parse(v)), "Data/horário inválidos."),
  duration_minutes: z.coerce.number().int().min(15).max(240).default(45),
  format: z.enum(["online", "presencial", "telefone"]).default("online"),
  location_or_link: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(1500).optional(),
});

const patchInterviewSchema = z.object({
  interview_id: z.string().uuid("ID da entrevista inválido."),
  status: z.enum(["scheduled", "completed", "cancelled"]),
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
    const parsed = interviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    // Normaliza datetime-local sem fuso ("YYYY-MM-DDTHH:mm") para Brasília (-03:00)
    const rawSched = parsed.data.scheduled_at.trim();
    const normalizedSched = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(rawSched)
      ? `${rawSched.length === 16 ? `${rawSched}:00` : rawSched}-03:00`
      : rawSched;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("interviews")
      .insert({
        application_id: id,
        scheduled_by: staff.id,
        interviewer_name: parsed.data.interviewer_name,
        scheduled_at: new Date(normalizedSched).toISOString(),
        duration_minutes: parsed.data.duration_minutes,
        format: parsed.data.format,
        location_or_link: parsed.data.location_or_link || null,
        notes: parsed.data.notes || null,
        status: "scheduled",
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Erro ao agendar entrevista." },
        { status: 500 }
      );
    }

    await supabase.from("application_events").insert({
      application_id: id,
      actor_id: staff.id,
      actor_name: staff.full_name,
      event_type: "interview_scheduled",
      metadata: {
        interviewer: parsed.data.interviewer_name,
        scheduled_at: data.scheduled_at,
      },
    });

    // Envia convite de entrevista por e-mail ao candidato (best-effort)
    let emailSent = false;
    try {
      const { data: appInfo } = await supabase
        .from("applications")
        .select("protocol, candidate:candidates(full_name, email), job:jobs(title)")
        .eq("id", id)
        .maybeSingle();
      const cand = appInfo ? unwrapOne(appInfo.candidate) : null;
      const job = appInfo ? unwrapOne(appInfo.job) : null;
      if (cand?.email && !cand.email.endsWith("@lgpd.local")) {
        const icsContent = buildInterviewIcs({
          title: `Entrevista ${brand.companyName}: ${job?.title || "Vaga"}`,
          description: `Entrevistador: ${data.interviewer_name}\nFormato: ${data.format}\nProtocolo: ${appInfo?.protocol || "-"}`,
          location: data.location_or_link || brand.primaryCity,
          startIso: data.scheduled_at,
          durationMinutes: data.duration_minutes,
        });
        await sendCorporateEmail({
          to: cand.email,
          subject: `Convite de Entrevista — ${job?.title || "Vaga"} | ${brand.companyName}`,
          text: `Olá ${cand.full_name.split(" ")[0]}!\n\nSua entrevista para a vaga de ${job?.title || "nossa equipe"} foi agendada:\n\nData e horário: ${formatDateTimeBR(data.scheduled_at)} (Horário de Brasília)\nEntrevistador(a): ${data.interviewer_name}\nFormato: ${data.format}\nLocal / Link: ${data.location_or_link || brand.primaryCity}${data.notes ? `\nObservações: ${data.notes}` : ""}\n\nEm anexo segue o convite de calendário (.ics) para adicionar à sua agenda.\n\nEquipe de Pessoas & Cultura — ${brand.legalName}`,
          attachments: [
            {
              filename: `entrevista-${appInfo?.protocol || data.id.slice(0, 8)}.ics`,
              content: icsContent,
              contentType: "text/calendar; charset=utf-8; method=PUBLISH",
            },
          ],
        });
        emailSent = true;
      }
    } catch (mailErr) {
      console.warn("Aviso envio e-mail de entrevista:", mailErr);
    }

    await logAudit({
      staff,
      action: "interview.scheduled",
      entityType: "application",
      entityId: id,
      details: { interviewId: data.id, format: data.format, emailSent },
    });

    return NextResponse.json({ interview: data, emailSent }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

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
    const parsed = patchInterviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("interviews")
      .update({ status: parsed.data.status })
      .eq("id", parsed.data.interview_id)
      .eq("application_id", id)
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Erro ao atualizar entrevista." },
        { status: 500 }
      );
    }

    await logAudit({
      staff,
      action: "interview.status_changed",
      entityType: "application",
      entityId: id,
      details: {
        interviewId: parsed.data.interview_id,
        status: parsed.data.status,
      },
    });

    return NextResponse.json({ interview: data });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const interviewId = searchParams.get("interviewId");
  if (!interviewId) {
    return NextResponse.json(
      { error: "interviewId ausente." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data: interview } = await supabase
    .from("interviews")
    .select(
      `
      *,
      application:applications (
        protocol,
        candidate:candidates ( full_name, email ),
        job:jobs ( title )
      )
    `
    )
    .eq("id", interviewId)
    .eq("application_id", id)
    .maybeSingle();

  if (!interview) {
    return NextResponse.json(
      { error: "Entrevista não encontrada." },
      { status: 404 }
    );
  }

  if (interview.status === "cancelled") {
    return NextResponse.json(
      { error: "Esta entrevista foi cancelada e não possui convite ativo." },
      { status: 409 }
    );
  }

  const app = unwrapOne(interview.application);
  const cand = app ? unwrapOne(app.candidate) : null;
  const job = app ? unwrapOne(app.job) : null;

  const ics = buildInterviewIcs({
    title: `Entrevista ${brand.companyName}: ${cand?.full_name || "Candidato"} — ${job?.title || "Vaga"}`,
    description: `Protocolo: ${app?.protocol || "-"}\nEntrevistador: ${interview.interviewer_name}\nFormato: ${interview.format}\nObservações: ${interview.notes || "-"}`,
    location: interview.location_or_link || brand.primaryCity,
    startIso: interview.scheduled_at,
    durationMinutes: interview.duration_minutes,
  });

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="entrevista-${app?.protocol || interviewId}.ics"`,
    },
  });
}

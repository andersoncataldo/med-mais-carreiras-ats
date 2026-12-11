import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sendCorporateEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";

const emailSchema = z.object({
  subject: z.string().trim().min(3, "Informe o assunto."),
  body: z.string().trim().min(10, "Escreva a mensagem."),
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
    const raw = await request.json();
    const parsed = emailSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data: app } = await supabase
      .from("applications")
      .select("id, protocol, candidate:candidates(full_name, email)")
      .eq("id", id)
      .maybeSingle();

    const cand = app?.candidate
      ? Array.isArray(app.candidate)
        ? app.candidate[0]
        : app.candidate
      : null;

    if (!cand?.email) {
      return NextResponse.json(
        { error: "Candidato sem e-mail cadastrado." },
        { status: 404 }
      );
    }

    await sendCorporateEmail({
      to: cand.email,
      subject: parsed.data.subject,
      text: parsed.data.body,
    });

    await supabase.from("application_events").insert({
      application_id: id,
      actor_id: staff.id,
      actor_name: staff.full_name,
      event_type: "email_sent",
      metadata: { to: cand.email, subject: parsed.data.subject },
    });

    await logAudit({
      staff,
      action: "candidate.email_sent",
      entityType: "application",
      entityId: id,
      details: { to: cand.email, subject: parsed.data.subject },
    });

    return NextResponse.json({
      ok: true,
      message: `E-mail enviado para ${cand.email}! (Em dev local, visualize em http://127.0.0.1:54324)`,
    });
  } catch (err) {
    console.error("Erro enviando e-mail SMTP:", err);
    return NextResponse.json(
      {
        error:
          "Não foi possível enviar pelo servidor SMTP configurado. Verifique se o Supabase/Mailpit local está ativo ou ajuste SMTP_HOST no .env.local.",
      },
      { status: 500 }
    );
  }
}

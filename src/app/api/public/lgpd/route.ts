import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const lgpdSchema = z.object({
  candidate_email: z.string().trim().email("Informe um e-mail válido.").max(180),
  request_type: z.enum(["export", "deletion"]),
  notes: z.string().trim().max(1000).optional(),
});

export async function POST(request: Request) {
  const ip = getClientIp(request);
  if (!checkRateLimit(`public-lgpd:${ip}`, 8, 60_000).allowed) {
    return NextResponse.json(
      { error: "Muitas solicitações em sequência. Aguarde um minuto." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = lgpdSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const email = parsed.data.candidate_email.toLowerCase();
    const admin = createAdminClient();

    const { data: existingPending } = await admin
      .from("lgpd_requests")
      .select("id")
      .eq("candidate_email", email)
      .eq("request_type", parsed.data.request_type)
      .eq("status", "pending")
      .maybeSingle();

    if (existingPending) {
      return NextResponse.json(
        {
          message:
            "Já existe uma solicitação pendente com este e-mail. Nossa equipe responderá dentro do prazo legal da LGPD.",
        },
        { status: 200 }
      );
    }

    const { error } = await admin.from("lgpd_requests").insert({
      candidate_email: email,
      request_type: parsed.data.request_type,
      notes: parsed.data.notes || null,
    });

    if (error) {
      console.error("Erro ao registrar solicitação LGPD:", error);
      return NextResponse.json(
        { error: "Não foi possível registrar sua solicitação." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        message:
          "Solicitação registrada com sucesso. Nossa equipe de privacidade responderá dentro do prazo legal da LGPD.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Erro POST /api/public/lgpd:", err);
    return NextResponse.json(
      { error: "Erro interno ao processar solicitação." },
      { status: 500 }
    );
  }
}

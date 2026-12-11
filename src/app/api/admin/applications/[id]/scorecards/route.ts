import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const scorecardSchema = z.object({
  technical_score: z.coerce.number().int().min(1).max(5),
  communication_score: z.coerce.number().int().min(1).max(5),
  culture_score: z.coerce.number().int().min(1).max(5),
  segment_score: z.coerce.number().int().min(1).max(5),
  recommendation: z.enum(["strong_yes", "yes", "neutral", "no"]),
  summary: z.string().trim().max(2000).optional(),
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
    const parsed = scorecardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Preencha todas as notas de 1 a 5 e a recomendação." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("application_scorecards")
      .insert({
        application_id: id,
        evaluator_id: staff.id,
        evaluator_name: staff.full_name,
        ...parsed.data,
        summary: parsed.data.summary || null,
      })
      .select("*")
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: "Erro ao salvar scorecard." },
        { status: 500 }
      );
    }

    await logAudit({
      staff,
      action: "scorecard.created",
      entityType: "application",
      entityId: id,
      details: { recommendation: parsed.data.recommendation },
    });

    return NextResponse.json({ scorecard: data }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

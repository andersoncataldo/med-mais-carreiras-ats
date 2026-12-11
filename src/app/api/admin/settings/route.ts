import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

const settingsSchema = z.object({
  company_name: z.string().trim().min(2),
  legal_name: z.string().trim().min(2),
  eyebrow: z.string().trim().min(2),
  group_name: z.string().trim().min(2),
  cnpj: z.string().trim().min(8),
  primary_city: z.string().trim().min(2),
  privacy_email: z.string().trim().email(),
  hero_title: z.string().trim().min(5),
  hero_subtitle: z.string().trim().min(10),
  default_benefits: z.string().trim(),
  whatsapp_templates: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().trim().min(2),
        stage: z.string(),
        body: z.string().trim().min(5),
      })
    )
    .optional(),
});

export async function PATCH(request: Request) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem alterar configurações globais." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const parsed = settingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("company_settings")
      .update(parsed.data)
      .eq("id", 1)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Erro ao salvar configurações." },
        { status: 500 }
      );
    }

    await logAudit({
      staff,
      action: "settings.updated",
      entityType: "company_settings",
      entityId: "1",
      details: { company_name: parsed.data.company_name },
    });

    return NextResponse.json({ settings: data });
  } catch {
    return NextResponse.json({ error: "Erro interno." }, { status: 500 });
  }
}

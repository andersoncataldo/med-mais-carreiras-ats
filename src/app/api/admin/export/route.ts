import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { brand } from "@/lib/brand";
import {
  REJECTION_REASONS,
  STAGE_MAP,
  type ApplicationStage,
} from "@/lib/types";
import { csvSafeCell, formatDateTimeBR, slugify, unwrapOne } from "@/lib/utils";

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("applications")
    .select(
      `
      protocol,
      stage,
      rating,
      utm_source,
      screening_score,
      ai_affinity_score,
      knockout_passed,
      rejection_reason,
      created_at,
      job:jobs ( title, department:departments ( name ) ),
      candidate:candidates ( full_name, email, phone, city, state, is_pcd )
    `
    )
    .order("created_at", { ascending: false })
    .limit(2000);

  if (error) {
    return NextResponse.json(
      { error: "Erro ao gerar exportação CSV." },
      { status: 500 }
    );
  }

  const header = [
    "Protocolo",
    "Candidato",
    "E-mail",
    "Telefone",
    "Cidade",
    "UF",
    "PcD",
    "Vaga",
    "Área",
    "Etapa",
    "Aderência Triagem (%)",
    "Afinidade RAG (%)",
    "Requisitos Essenciais",
    "Estrelas",
    "Motivo Encerramento",
    "Canal (UTM)",
    "Data Inscrição (BRT)",
  ];

  const rows = (data || []).map((row) => {
    const job = unwrapOne(row.job);
    const dept = job ? unwrapOne(job.department) : null;
    const cand = unwrapOne(row.candidate);
    const stageLabel =
      STAGE_MAP[row.stage as ApplicationStage]?.label || row.stage;
    const rejectionLabel = row.rejection_reason
      ? REJECTION_REASONS.find((r) => r.id === row.rejection_reason)?.label ||
        row.rejection_reason
      : "";

    return [
      row.protocol,
      cand?.full_name || "",
      cand?.email || "",
      cand?.phone || "",
      cand?.city || "",
      cand?.state || "",
      cand?.is_pcd ? "Sim" : "Não",
      job?.title || "",
      dept?.name || "",
      stageLabel,
      row.screening_score ?? "",
      row.ai_affinity_score ?? "",
      row.knockout_passed ? "Atende" : "Alerta",
      row.rating ?? "",
      rejectionLabel,
      row.utm_source || "portal",
      formatDateTimeBR(row.created_at),
    ]
      .map(csvSafeCell)
      .join(";");
  });

  const csv =
    "\uFEFF" + [header.map(csvSafeCell).join(";"), ...rows].join("\r\n");

  await logAudit({
    staff,
    action: "analytics.csv_exported",
    entityType: "applications",
    details: { rows: rows.length },
  });

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="funil-${slugify(brand.companyName)}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

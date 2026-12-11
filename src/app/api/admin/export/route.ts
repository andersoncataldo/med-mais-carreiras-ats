import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";
import { STAGE_MAP, type ApplicationStage } from "@/lib/types";

function csvCell(val: unknown): string {
  const s = String(val ?? "").replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET() {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const supabase = await createClient();
  const { data } = await supabase
    .from("applications")
    .select(
      `
      protocol,
      stage,
      rating,
      utm_source,
      screening_score,
      knockout_passed,
      created_at,
      job:jobs ( title, department:departments ( name ) ),
      candidate:candidates ( full_name, email, phone, city, state, is_pcd )
    `
    )
    .order("created_at", { ascending: false });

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
    "Aderência (%)",
    "Requisitos Essenciais",
    "Estrelas",
    "Canal (UTM)",
    "Data Inscrição",
  ];

  const rows = (data || []).map((row) => {
    const job = Array.isArray(row.job) ? row.job[0] : row.job;
    const dept = job?.department
      ? Array.isArray(job.department)
        ? job.department[0]
        : job.department
      : null;
    const cand = Array.isArray(row.candidate) ? row.candidate[0] : row.candidate;
    const stageLabel =
      STAGE_MAP[row.stage as ApplicationStage]?.label || row.stage;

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
      row.knockout_passed ? "Atende" : "Alerta",
      row.rating ?? "",
      row.utm_source || "portal",
      new Date(row.created_at).toLocaleString("pt-BR"),
    ]
      .map(csvCell)
      .join(";");
  });

  const csv = "\uFEFF" + [header.map(csvCell).join(";"), ...rows].join("\r\n");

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
      "Content-Disposition": `attachment; filename="funil-med-mais-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}

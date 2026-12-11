import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

/**
 * GET /api/admin/lgpd/[id] — Exporta dossiê JSON do titular conforme Art. 18 da LGPD.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { id } = await params;
  const admin = createAdminClient();

  const { data: reqRow } = await admin
    .from("lgpd_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!reqRow) {
    return NextResponse.json(
      { error: "Solicitação LGPD não encontrada." },
      { status: 404 }
    );
  }

  const { data: candidate } = await admin
    .from("candidates")
    .select(
      `
      full_name, email, phone, city, state, linkedin_url,
      professional_summary, is_pcd, lgpd_consent_at, lgpd_retention_until,
      applications (
        protocol, stage, answers, created_at,
        job:jobs ( title, location_city, location_state )
      )
    `
    )
    .ilike("email", reqRow.candidate_email)
    .maybeSingle();

  await logAudit({
    staff,
    action: "lgpd.exported",
    entityType: "lgpd_request",
    entityId: id,
    details: { email: reqRow.candidate_email },
  });

  return NextResponse.json({
    exportedAt: new Date().toISOString(),
    request: reqRow,
    titularData: candidate || null,
  });
}

/**
 * POST /api/admin/lgpd/[id] — Executa anonimização/exclusão ou conclui solicitação LGPD.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem concluir solicitações LGPD." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const action = body.action === "anonymize" ? "anonymize" : "complete";

  const admin = createAdminClient();
  const { data: reqRow } = await admin
    .from("lgpd_requests")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!reqRow) {
    return NextResponse.json(
      { error: "Solicitação não encontrada." },
      { status: 404 }
    );
  }

  if (action === "anonymize") {
    const { data: candidate } = await admin
      .from("candidates")
      .select("id, resume_path, applications(id, resume_path)")
      .ilike("email", reqRow.candidate_email)
      .maybeSingle();

    if (candidate) {
      // Remove arquivos PDF do bucket privado `resumes`
      const pathsToRemove = new Set<string>();
      if (candidate.resume_path) pathsToRemove.add(candidate.resume_path);
      for (const app of (candidate.applications as { resume_path: string | null }[]) || []) {
        if (app.resume_path) pathsToRemove.add(app.resume_path);
      }
      if (pathsToRemove.size > 0) {
        await admin.storage.from("resumes").remove(Array.from(pathsToRemove));
      }

      // Anonimiza PII preservando métricas agregadas do funil
      const anonToken = candidate.id.slice(0, 8);
      await admin
        .from("candidates")
        .update({
          full_name: `Titular Anonimizado (${anonToken})`,
          email: `anonimizado-${anonToken}@lgpd.local`,
          phone: "00000000000",
          linkedin_url: null,
          portfolio_url: null,
          professional_summary: null,
          resume_path: null,
          resume_filename: null,
        })
        .eq("id", candidate.id);

      await admin
        .from("applications")
        .update({ resume_path: null, resume_filename: null, answers: {} })
        .eq("candidate_id", candidate.id);
    }
  }

  await admin
    .from("lgpd_requests")
    .update({ status: "completed", resolved_at: new Date().toISOString() })
    .eq("id", id);

  await logAudit({
    staff,
    action: action === "anonymize" ? "lgpd.anonymized" : "lgpd.completed",
    entityType: "lgpd_request",
    entityId: id,
    details: { email: reqRow.candidate_email, type: reqRow.request_type },
  });

  return NextResponse.json({ ok: true });
}

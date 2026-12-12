import { NextResponse } from "next/server";
import { getCurrentStaff } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import { logAudit } from "@/lib/audit";

/**
 * GET /api/admin/lgpd/[id] — Exporta dossiê JSON do titular conforme Art. 18 da LGPD (Admin-only).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const staff = await getCurrentStaff();
  if (!staff || staff.role !== "admin") {
    return NextResponse.json(
      { error: "Apenas administradores podem exportar dossiês LGPD." },
      { status: 403 }
    );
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
    .eq("email", reqRow.candidate_email.toLowerCase())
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
 * POST /api/admin/lgpd/[id] — Executa anonimização completa (incluindo is_pcd,
 * Storage PDF, conta Auth vinculada e notas do titular) ou conclui solicitação LGPD.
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
  const action =
    body.action === "anonymize"
      ? "anonymize"
      : body.action === "reject"
        ? "reject"
        : "complete";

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

  if (action === "reject") {
    await admin
      .from("lgpd_requests")
      .update({ status: "rejected", resolved_at: new Date().toISOString() })
      .eq("id", id);

    await logAudit({
      staff,
      action: "lgpd.rejected",
      entityType: "lgpd_request",
      entityId: id,
      details: { email: reqRow.candidate_email, type: reqRow.request_type },
    });

    return NextResponse.json({ ok: true });
  }

  if (action === "anonymize") {
    const email = reqRow.candidate_email.toLowerCase();
    const { data: candidate } = await admin
      .from("candidates")
      .select("id, auth_user_id, resume_path, applications(id, resume_path)")
      .eq("email", email)
      .maybeSingle();

    if (candidate) {
      const appRows =
        (candidate.applications as { id: string; resume_path: string | null }[]) ||
        [];
      const appIds = appRows.map((a) => a.id);

      // 1. Remove arquivos PDF do bucket privado `resumes`
      const pathsToRemove = new Set<string>();
      if (candidate.resume_path) pathsToRemove.add(candidate.resume_path);
      for (const app of appRows) {
        if (app.resume_path) pathsToRemove.add(app.resume_path);
      }
      if (pathsToRemove.size > 0) {
        await admin.storage.from("resumes").remove(Array.from(pathsToRemove));
      }

      // 2. Anonimiza TODOS os campos PII, sensíveis (Art. 11) e vetores RAG
      const anonToken = candidate.id.slice(0, 8);
      await admin
        .from("candidates")
        .update({
          auth_user_id: null,
          full_name: `Titular Anonimizado (${anonToken})`,
          email: `anonimizado-${anonToken}@lgpd.local`,
          phone: "00000000000",
          city: "Anonimizado",
          state: "NA",
          is_pcd: false,
          linkedin_url: null,
          portfolio_url: null,
          professional_summary: null,
          resume_path: null,
          resume_filename: null,
          resume_extracted_text: null,
          extracted_skills: [],
          rag_embedding: null,
        })
        .eq("id", candidate.id);

      await admin
        .from("applications")
        .update({
          resume_path: null,
          resume_filename: null,
          answers: {},
          candidate_feedback: null,
          ai_analysis: null,
          ai_affinity_score: null,
        })
        .eq("candidate_id", candidate.id);

      if (appIds.length > 0) {
        // Expira propostas ativas e limpa PII residual em notas, entrevistas e eventos
        await admin
          .from("job_offers")
          .update({ candidate_response_notes: null, status: "expired" })
          .in("application_id", appIds)
          .eq("status", "sent");
        await admin
          .from("job_offers")
          .update({ candidate_response_notes: null })
          .in("application_id", appIds);
        await admin
          .from("application_notes")
          .update({ content: "[Nota removida por solicitação LGPD]" })
          .in("application_id", appIds);
        await admin
          .from("interviews")
          .update({ notes: null, location_or_link: null })
          .in("application_id", appIds);
        await admin
          .from("application_events")
          .update({ metadata: null })
          .in("application_id", appIds);
      }

      // 3. Remove conta de autenticação do candidato (caso exista e não seja staff)
      if (candidate.auth_user_id) {
        const { data: authUser } = await admin.auth.admin.getUserById(
          candidate.auth_user_id
        );
        const role = authUser?.user?.app_metadata?.role;
        if (role !== "admin" && role !== "recruiter") {
          await admin.auth.admin.deleteUser(candidate.auth_user_id);
        }
      }
    }
  }

  await admin
    .from("lgpd_requests")
    .update({
      status: "completed",
      resolved_at: new Date().toISOString(),
      ...(action === "anonymize"
        ? { notes: "[Dados pessoais anonimizados conforme Art. 18 LGPD]" }
        : {}),
    })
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

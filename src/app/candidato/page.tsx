import { redirect } from "next/navigation";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import { createAdminClient, createClient } from "@/lib/supabase/server";
import {
  CandidatePortalClient,
  type CandidateApplicationSummary,
} from "@/components/candidate/candidate-portal-client";
import type { Candidate } from "@/lib/types";
import { unwrapOne } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CandidatePortalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !user.email) {
    redirect("/candidato/entrar");
  }

  // Isola contas internas de RH da Área do Candidato
  const appRole = user.app_metadata?.role;
  if (appRole === "admin" || appRole === "recruiter") {
    redirect("/admin");
  }

  const admin = createAdminClient();
  const email = user.email.toLowerCase();

  let { data: candidate } = await admin
    .from("candidates")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  // Só vincula cadastro prévio se e-mail estiver confirmado E sem outro proprietário!
  if (!candidate && user.email_confirmed_at) {
    const { data: byEmail } = await admin
      .from("candidates")
      .select("*")
      .eq("email", email)
      .is("auth_user_id", null)
      .maybeSingle();

    if (byEmail) {
      const { data: linked } = await admin
        .from("candidates")
        .update({ auth_user_id: user.id })
        .eq("id", byEmail.id)
        .is("auth_user_id", null)
        .select("*")
        .maybeSingle();
      candidate = linked;
    }
  }

  let applications: CandidateApplicationSummary[] = [];
  if (candidate) {
    const { data: apps } = await admin
      .from("applications")
      .select(
        `
        id, protocol, stage, candidate_feedback, keep_in_talent_pool, created_at,
        job:jobs ( title, slug, location_city, location_state, department:departments ( name ) ),
        offer:job_offers ( token, status, start_date )
      `
      )
      .eq("candidate_id", candidate.id)
      .order("created_at", { ascending: false })
      .limit(50);

    applications = (apps || []).map((row) => {
      const j = unwrapOne(row.job);
      const dept = j ? unwrapOne(j.department) : null;
      const off = unwrapOne(row.offer);

      return {
        id: row.id,
        protocol: row.protocol,
        stage: row.stage as CandidateApplicationSummary["stage"],
        candidate_feedback: row.candidate_feedback,
        keep_in_talent_pool: row.keep_in_talent_pool,
        created_at: row.created_at,
        job: j ? { ...j, department: dept } : null,
        offer: off || null,
      };
    });
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <CandidatePortalClient
          userEmail={user.email}
          initialCandidate={(candidate as Candidate | null) || null}
          applications={applications}
        />
      </main>
      <BrandFooter />
    </div>
  );
}

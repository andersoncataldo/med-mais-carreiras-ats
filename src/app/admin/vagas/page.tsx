import Link from "next/link";
import { BriefcaseBusiness, Plus } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { JobsTableClient } from "@/components/admin/jobs-table-client";
import type { Job } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminJobsPage() {
  const staff = await requireStaff();
  const supabase = await createClient();

  const [jobsRes, appsRes] = await Promise.all([
    supabase
      .from("jobs")
      .select(
        `
        *,
        department:departments ( id, name, slug, is_active )
      `
      )
      .order("created_at", { ascending: false }),
    supabase.from("applications").select("job_id"),
  ]);

  const countsByJob = new Map<string, number>();
  for (const row of appsRes.data || []) {
    countsByJob.set(row.job_id, (countsByJob.get(row.job_id) || 0) + 1);
  }

  const jobs: Job[] = ((jobsRes.data || []) as Job[]).map((j) => ({
    ...j,
    applications_count: countsByJob.get(j.id) || 0,
  }));

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="enterprise-page-badge">
            <BriefcaseBusiness className="h-3.5 w-3.5" />
            RECRUTAMENTO &bull; MAIS SAÚDE
          </p>
          <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
            Vagas e Processos Seletivos
          </h1>
          <p className="enterprise-page-subtitle">
            Publique oportunidades, acompanhe inscritos e gere QR Codes com
            rastreamento de canal.
          </p>
        </div>
        <Link href="/admin/vagas/nova" className="btn-primary text-xs">
          <Plus className="h-4 w-4" />
          Criar Nova Vaga
        </Link>
      </div>

      <JobsTableClient initialJobs={jobs} staffRole={staff.role} />
    </div>
  );
}

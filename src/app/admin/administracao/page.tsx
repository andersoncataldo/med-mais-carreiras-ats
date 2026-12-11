import { Shield } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdministrationClient } from "@/components/admin/administration-client";
import type {
  AuditLog,
  Department,
  LgpdRequest,
  StaffProfile,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdministrationPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const { aba } = await searchParams;
  const staff = await requireStaff();
  const supabase = await createClient();

  const [usersRes, deptsRes, jobsRes, lgpdRes, logsRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active, created_at")
      .in("role", ["admin", "recruiter"])
      .order("created_at", { ascending: false }),
    supabase
      .from("departments")
      .select("id, name, slug, is_active, sort_order")
      .order("sort_order", { ascending: true }),
    supabase.from("jobs").select("department_id"),
    supabase
      .from("lgpd_requests")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const jobCountByDept = new Map<string, number>();
  for (const j of jobsRes.data || []) {
    jobCountByDept.set(
      j.department_id,
      (jobCountByDept.get(j.department_id) || 0) + 1
    );
  }

  const departments: Department[] = ((deptsRes.data || []) as Department[]).map(
    (d) => ({
      ...d,
      jobs_count: jobCountByDept.get(d.id) || 0,
    })
  );

  return (
    <div className="space-y-5">
      <div>
        <p className="enterprise-page-badge">
          <Shield className="h-3.5 w-3.5" />
          GOVERNANÇA CORPORATIVA &bull; MAIS SAÚDE
        </p>
        <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
          Administração da Plataforma
        </h1>
        <p className="enterprise-page-subtitle">
          Gerencie usuários internos (RBAC), áreas da distribuidora, solicitações
          LGPD e logs de auditoria.
        </p>
      </div>

      <AdministrationClient
        currentStaff={staff}
        initialUsers={(usersRes.data || []) as StaffProfile[]}
        initialDepartments={departments}
        initialLgpd={(lgpdRes.data || []) as LgpdRequest[]}
        initialLogs={(logsRes.data || []) as AuditLog[]}
        initialTab={aba || "usuarios"}
      />
    </div>
  );
}

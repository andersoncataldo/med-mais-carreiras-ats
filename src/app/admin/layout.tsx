import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "@/components/admin/admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await requireStaff();
  const supabase = await createClient();

  const [newAppsRes, pendingLgpdRes] = await Promise.all([
    supabase
      .from("applications")
      .select("id", { count: "exact", head: true })
      .eq("stage", "inscrito"),
    supabase
      .from("lgpd_requests")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
  ]);

  return (
    <AdminShell
      staff={staff}
      newApplicationsCount={newAppsRes.count || 0}
      pendingLgpdCount={pendingLgpdRes.count || 0}
    >
      {children}
    </AdminShell>
  );
}

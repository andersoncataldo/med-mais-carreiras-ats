import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { JobForm } from "@/components/admin/job-form";
import type { Department, Job, JobQuestion } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EditJobPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [jobRes, deptsRes] = await Promise.all([
    supabase
      .from("jobs")
      .select("*, questions:job_questions(*)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("departments")
      .select("id, name, slug, is_active")
      .order("sort_order", { ascending: true }),
  ]);

  if (!jobRes.data) {
    notFound();
  }

  const job: Job = {
    ...(jobRes.data as Job),
    questions: ((jobRes.data.questions || []) as JobQuestion[]).sort(
      (a, b) => a.sort_order - b.sort_order
    ),
  };

  const visibleDepartments = ((deptsRes.data || []) as Department[]).filter(
    (d) => d.is_active || d.id === job.department_id
  );

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <Link
          href="/admin/vagas"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#2f3e68]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Voltar para Vagas
        </Link>
        <h1 className="enterprise-page-title mt-2 text-2xl sm:text-3xl">
          Editar Vaga
        </h1>
      </div>

      <JobForm departments={visibleDepartments} initialJob={job} />
    </div>
  );
}

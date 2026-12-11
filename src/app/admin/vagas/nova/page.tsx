import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { JobForm } from "@/components/admin/job-form";
import type { Department } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function NewJobPage() {
  const supabase = await createClient();
  const [deptsRes, settingsRes] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, slug, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true }),
    supabase
      .from("company_settings")
      .select("default_benefits, primary_city")
      .eq("id", 1)
      .maybeSingle(),
  ]);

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
          Nova Oportunidade
        </h1>
      </div>

      <JobForm
        departments={(deptsRes.data || []) as Department[]}
        defaultBenefits={settingsRes.data?.default_benefits || ""}
      />
    </div>
  );
}

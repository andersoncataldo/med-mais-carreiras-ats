import { createClient } from "@/lib/supabase/server";
import {
  TalentBankClient,
  type TalentRow,
} from "@/components/admin/talent-bank-client";

export const dynamic = "force-dynamic";

export default async function AdminTalentsPage() {
  const supabase = await createClient();

  const { data } = await supabase
    .from("candidates")
    .select(
      `
      *,
      applications (
        id,
        protocol,
        stage,
        job:jobs ( title )
      )
    `
    )
    .order("created_at", { ascending: false });

  const talents: TalentRow[] = (data || []).map((row) => ({
    ...row,
    applications: (row.applications || []).map(
      (a: {
        id: string;
        protocol: string;
        stage: TalentRow["applications"][number]["stage"];
        job: { title: string } | { title: string }[] | null;
      }) => ({
        ...a,
        job: Array.isArray(a.job) ? a.job[0] || null : a.job,
      })
    ),
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <p className="enterprise-eyebrow">Base Unificada de Perfis</p>
        <h1 className="enterprise-page-title mt-1 text-2xl sm:text-3xl">
          Banco de Talentos
        </h1>
        <p className="mt-1 text-xs text-[#64748b]">
          Pesquise todos os candidatos que já se inscreveram na Med Mais Saúde,
          com controle de retenção LGPD e contato rápido por WhatsApp.
        </p>
      </div>

      <TalentBankClient talents={talents} />
    </div>
  );
}

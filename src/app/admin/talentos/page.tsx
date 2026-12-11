import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import {
  TalentBankClient,
  type TalentRow,
} from "@/components/admin/talent-bank-client";
import { unwrapOne } from "@/lib/utils";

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
        job_id,
        job:jobs ( title )
      )
    `
    )
    .order("created_at", { ascending: false })
    .limit(300);

  const talents: TalentRow[] = (data || []).map((row) => ({
    ...row,
    applications: (row.applications || []).map(
      (a: {
        id: string;
        protocol: string;
        stage: TalentRow["applications"][number]["stage"];
        job_id: string;
        job: { title: string } | { title: string }[] | null;
      }) => ({
        ...a,
        job: unwrapOne(a.job),
      })
    ),
  }));

  return (
    <div className="space-y-5">
      <div>
        <p className="enterprise-page-badge">
          <Users className="h-3.5 w-3.5" />
          BASE UNIFICADA &bull; {brand.companyName.toUpperCase()}
        </p>
        <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
          Banco de Talentos
        </h1>
        <p className="enterprise-page-subtitle">
          Pesquise todos os candidatos que já se inscreveram na{" "}
          {brand.companyName}, filtre por etapa ou estado e acesse currículos
          com controle LGPD.
        </p>
      </div>

      <TalentBankClient talents={talents} />
    </div>
  );
}

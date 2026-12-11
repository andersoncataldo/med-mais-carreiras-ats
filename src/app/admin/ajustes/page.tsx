import { Settings } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import { SettingsClient } from "@/components/admin/settings-client";
import type { CompanySettings } from "@/lib/types";

export const dynamic = "force-dynamic";

const FALLBACK_SETTINGS: CompanySettings = {
  id: 1,
  company_name: brand.companyName,
  legal_name: brand.legalName,
  eyebrow: brand.eyebrow,
  group_name: brand.groupName,
  cnpj: brand.cnpj,
  primary_city: brand.primaryCity,
  privacy_email: brand.privacyEmail,
  hero_title: `Construa sua carreira na ${brand.companyName}`,
  hero_subtitle:
    "Conectamos saúde, logística e excelência comercial todos os dias.",
  default_benefits: "- Vale-alimentação\n- Plano de saúde",
  whatsapp_templates: [],
};

export default async function SettingsPage() {
  const staff = await requireStaff();
  const supabase = await createClient();

  const { data } = await supabase
    .from("company_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  return (
    <div className="space-y-5">
      <div>
        <p className="enterprise-page-badge">
          <Settings className="h-3.5 w-3.5" />
          CONFIGURAÇÕES &bull; MAIS SAÚDE
        </p>
        <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
          Ajustes &amp; White-Label
        </h1>
        <p className="enterprise-page-subtitle">
          Gerencie seu perfil, textos institucionais do portal e biblioteca de
          mensagens para candidatos.
        </p>
      </div>

      <SettingsClient
        staff={staff}
        initialSettings={(data as CompanySettings | null) || FALLBACK_SETTINGS}
      />
    </div>
  );
}

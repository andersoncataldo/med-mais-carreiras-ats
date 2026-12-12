import { Kanban } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { KanbanBoard } from "@/components/admin/kanban-board";
import type { Application, JobOffer, WhatsAppTemplate } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminKanbanPage({
  searchParams,
}: {
  searchParams: Promise<{ vaga?: string }>;
}) {
  const { vaga } = await searchParams;
  const supabase = await createClient();

  let appsQuery = supabase
    .from("applications")
    .select(
      `
        *,
        job:jobs (
          id,
          title,
          slug,
          location_city,
          location_state,
          department:departments ( id, name )
        ),
        candidate:candidates ( * ),
        notes:application_notes ( * ),
        events:application_events ( * ),
        scorecards:application_scorecards ( * ),
        interviews:interviews ( * ),
        offer:job_offers ( * )
      `
    )
    .order("created_at", { ascending: false })
    .limit(300);

  if (vaga && vaga !== "all") {
    appsQuery = appsQuery.eq("job_id", vaga);
  }

  const [appsRes, jobsRes, settingsRes] = await Promise.all([
    appsQuery,
    supabase
      .from("jobs")
      .select("id, title, department:departments(name)")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("company_settings")
      .select("whatsapp_templates, default_benefits")
      .eq("id", 1)
      .maybeSingle(),
  ]);

  const applications = ((appsRes.data || []) as (Application & {
    offer?: JobOffer | JobOffer[] | null;
  })[]).map((a) => ({
    ...a,
    offer: Array.isArray(a.offer) ? a.offer[0] || null : a.offer || null,
    notes: (a.notes || []).sort(
      (x, y) =>
        new Date(y.created_at).getTime() - new Date(x.created_at).getTime()
    ),
    events: (a.events || []).sort(
      (x, y) =>
        new Date(y.created_at).getTime() - new Date(x.created_at).getTime()
    ),
    scorecards: (a.scorecards || []).sort(
      (x, y) =>
        new Date(y.created_at).getTime() - new Date(x.created_at).getTime()
    ),
    interviews: (a.interviews || []).sort(
      (x, y) =>
        new Date(y.scheduled_at).getTime() - new Date(x.scheduled_at).getTime()
    ),
  }));

  const jobOptions = (jobsRes.data || []).map((j) => {
    const dept = Array.isArray(j.department) ? j.department[0] : j.department;
    return {
      id: j.id,
      title: j.title,
      departmentName: dept?.name || "Geral",
    };
  });

  const whatsappTemplates =
    (settingsRes.data?.whatsapp_templates as WhatsAppTemplate[] | null) || [];
  const defaultBenefits =
    settingsRes.data?.default_benefits ||
    "- Vale-alimentação / refeição\n- Plano de saúde e odontológico";

  return (
    <div className="space-y-5">
      <div>
        <p className="enterprise-page-badge">
          <Kanban className="h-3.5 w-3.5" />
          PIPELINE DE RECRUTAMENTO &bull; MAIS SAÚDE
        </p>
        <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
          Kanban de Candidatos
        </h1>
        <p className="enterprise-page-subtitle">
          Compare finalistas lado a lado, envie Carta Proposta Digital com
          checklist admissional ou encerre candidaturas com feedback humanizado.
        </p>
      </div>

      <KanbanBoard
        initialApplications={applications}
        jobs={jobOptions}
        initialJobId={vaga || "all"}
        whatsappTemplates={whatsappTemplates}
        defaultBenefits={defaultBenefits}
      />
    </div>
  );
}

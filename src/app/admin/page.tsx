import Link from "next/link";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  Clock,
  Download,
  Kanban,
  PieChart,
  Plus,
  Shield,
  ShieldCheck,
  TrendingUp,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import {
  PIPELINE_STAGES,
  REJECTION_REASONS,
  STAGE_MAP,
  type ApplicationStage,
} from "@/lib/types";
import {
  computeStageAging,
  formatDateBR,
  formatDateTimeBR,
  unwrapOne,
} from "@/lib/utils";

export const dynamic = "force-dynamic";

const CHANNEL_LABELS: Record<string, string> = {
  portal: "Portal Direto",
  whatsapp: "WhatsApp",
  linkedin: "LinkedIn",
  indicacao: "Indicação Interna",
  cartaz: "Cartaz / QR Code",
  banco_espontaneo: "Banco Espontâneo",
  xml_feed: "Feed XML (Agregadores)",
};

export default async function AdminDashboardPage() {
  const supabase = await createClient();

  const [
    jobsRes,
    appsRes,
    candidatesCountRes,
    interviewsRes,
    interviewsCountRes,
    offersRes,
  ] = await Promise.all([
    supabase.from("jobs").select("id, status, title").limit(200),
    supabase
      .from("applications")
      .select(
        `
          id,
          protocol,
          stage,
          stage_entered_at,
          utm_source,
          screening_score,
          ai_affinity_score,
          knockout_passed,
          rejection_reason,
          created_at,
          hired_at,
          job:jobs ( id, title ),
          candidate:candidates ( id, full_name, email, city, state )
        `
      )
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("candidates").select("id", { count: "exact", head: true }),
    supabase
      .from("interviews")
      .select(
        `
          id,
          interviewer_name,
          scheduled_at,
          format,
          status,
          application:applications (
            id,
            protocol,
            candidate:candidates ( full_name ),
            job:jobs ( title )
          )
        `
      )
      .eq("status", "scheduled")
      .gte("scheduled_at", new Date().toISOString())
      .order("scheduled_at", { ascending: true })
      .limit(6),
    supabase
      .from("interviews")
      .select("id", { count: "exact", head: true })
      .eq("status", "scheduled")
      .gte("scheduled_at", new Date().toISOString()),
    supabase.from("job_offers").select("status").limit(300),
  ]);

  const jobs = jobsRes.data || [];
  const applications = appsRes.data || [];
  const totalCandidates = candidatesCountRes.count || 0;
  const upcomingInterviews = interviewsRes.data || [];
  const totalUpcomingInterviews =
    interviewsCountRes.count ?? upcomingInterviews.length;
  const offers = offersRes.data || [];

  const overdueSlaApps = applications.filter((a) => {
    const aging = computeStageAging(
      a.stage,
      a.stage_entered_at || a.created_at
    );
    return aging.status === "overdue";
  });

  const publishedJobs = jobs.filter((j) => j.status === "published").length;
  const hiredApps = applications.filter((a) => a.stage === "contratado");

  const respondedOffers = offers.filter(
    (o) => o.status === "accepted" || o.status === "declined"
  );
  const acceptedOffers = offers.filter((o) => o.status === "accepted").length;
  const offerAcceptRate =
    respondedOffers.length > 0
      ? Math.round((acceptedOffers / respondedOffers.length) * 100)
      : null;

  const avgTimeToHireDays =
    hiredApps.length > 0
      ? Math.max(
          1,
          Math.round(
            hiredApps.reduce((sum, a) => {
              const end = a.hired_at ? new Date(a.hired_at) : new Date();
              const start = new Date(a.created_at);
              return sum + (end.getTime() - start.getTime()) / 86_400_000;
            }, 0) / hiredApps.length
          )
        )
      : null;

  const stageCounts = PIPELINE_STAGES.map((s) => ({
    ...s,
    count: applications.filter((a) => a.stage === s.id).length,
  }));
  const maxStageCount = Math.max(...stageCounts.map((s) => s.count), 1);

  // Canais de origem (UTM)
  const channelMap = new Map<string, number>();
  for (const app of applications) {
    const src = (app.utm_source || "portal").toLowerCase();
    channelMap.set(src, (channelMap.get(src) || 0) + 1);
  }
  const channels = Array.from(channelMap.entries())
    .map(([key, count]) => ({
      key,
      label: CHANNEL_LABELS[key] || key,
      count,
      pct:
        applications.length > 0
          ? Math.round((count / applications.length) * 100)
          : 0,
    }))
    .sort((a, b) => b.count - a.count);

  // Motivos estruturados de encerramento/reprovação
  const reasonMap = new Map<string, number>();
  for (const app of applications) {
    if (app.rejection_reason) {
      reasonMap.set(
        app.rejection_reason,
        (reasonMap.get(app.rejection_reason) || 0) + 1
      );
    }
  }
  const rejectionBreakdown = Array.from(reasonMap.entries())
    .map(([id, count]) => ({
      id,
      label: REJECTION_REASONS.find((r) => r.id === id)?.label || id,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="enterprise-page-badge">
            <ShieldCheck className="h-3.5 w-3.5" />
            PORTAL DE TALENTOS &bull; {brand.companyName.toUpperCase()}
          </p>
          <h1 className="enterprise-page-title mt-1 text-[clamp(1.5rem,2.5vw,2rem)]">
            Painel de Recrutamento &amp; Seleção
          </h1>
          <p className="enterprise-page-subtitle">
            Acompanhe vagas abertas, eficiência do funil, motivos de
            encerramento, canais UTM e entrevistas agendadas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a href="/api/admin/export" className="btn-secondary text-xs">
            <Download className="h-4 w-4 text-[#2f3e68]" />
            Exportar CSV
          </a>
          <Link href="/admin/kanban" className="btn-secondary text-xs">
            <Kanban className="h-4 w-4 text-[#2f3e68]" />
            Kanban
          </Link>
          <Link href="/admin/vagas/nova" className="btn-primary text-xs">
            <Plus className="h-4 w-4" />
            Nova Vaga
          </Link>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <span className="kpi-card-label">Vagas Publicadas</span>
            <span className="kpi-card-icone kpi-card-icone--blue">
              <BriefcaseBusiness className="h-4 w-4" />
            </span>
          </div>
          <div>
            <p className="kpi-card-value">{publishedJobs} Vagas</p>
            <p className="kpi-card-sublabel">
              {jobs.length} processos cadastrados no total
            </p>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <span className="kpi-card-label">Candidaturas</span>
            <span className="kpi-card-icone kpi-card-icone--green">
              <Users className="h-4 w-4" />
            </span>
          </div>
          <div>
            <p className="kpi-card-value">{applications.length}</p>
            <p className="kpi-card-sublabel">
              {totalCandidates} talentos no banco unificado
            </p>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <span className="kpi-card-label">Time-to-Hire Médio</span>
            <span className="kpi-card-icone kpi-card-icone--purple">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <div>
            <p className="kpi-card-value">
              {avgTimeToHireDays ? `${avgTimeToHireDays} dias` : "—"}
            </p>
            <p className="kpi-card-sublabel">
              {hiredApps.length} contratado(s)
              {offerAcceptRate !== null
                ? ` · ${offerAcceptRate}% aceite de propostas`
                : ""}
            </p>
          </div>
        </div>

        <div className="kpi-card">
          <div className="flex items-start justify-between">
            <span className="kpi-card-label">Entrevistas Próximas</span>
            <span className="kpi-card-icone kpi-card-icone--amber">
              <CalendarClock className="h-4 w-4" />
            </span>
          </div>
          <div>
            <p className="kpi-card-value">
              {totalUpcomingInterviews} Agendada(s)
            </p>
            <p className="kpi-card-sublabel">
              Convites com arquivo .ics integrado
            </p>
          </div>
        </div>
      </div>

      {/* Faixa Informativa Estilo Central: SLA + Governança LGPD/IA */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card-enterprise flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                overdueSlaApps.length > 0
                  ? "border-[#fde68a] bg-[#fffbeb] text-[#b45309]"
                  : "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
              }`}
            >
              <Clock className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0f172a]">
                {overdueSlaApps.length > 0
                  ? `${overdueSlaApps.length} candidatura(s) acima do SLA da etapa`
                  : "SLA do Funil 100% em dia"}
              </p>
              <p className="text-xs text-[#64748b]">
                {overdueSlaApps.length > 0
                  ? "Há candidatos aguardando retorno acima do prazo ideal (3–7 dias por etapa)."
                  : "Nenhum candidato parado acima do prazo operacional nas etapas ativas."}
              </p>
            </div>
          </div>
          <Link href="/admin/kanban" className="btn-secondary text-xs">
            Revisar Kanban
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="card-enterprise flex flex-wrap items-center justify-between gap-4 p-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#e2e8f0] bg-[#2f3e68]/10 text-[#2f3e68]">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#0f172a]">
                Governança LGPD &amp; RAG Consultivo Ativo
              </p>
              <p className="text-xs text-[#64748b]">
                RLS em todas as tabelas, busca semântica pgvector/FTS e apoio
                explicável com decisão humana.
              </p>
            </div>
          </div>
          <Link href="/admin/administracao" className="btn-secondary text-xs">
            Administração
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Analytics: Funil + Origem UTM + Motivos de Encerramento */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="card-enterprise p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0f172a]">
                Funil por Etapa
              </h2>
              <p className="text-xs text-[#64748b]">
                Distribuição de candidatos no pipeline
              </p>
            </div>
            <span className="status-badge badge-info">
              {applications.length} no funil
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {stageCounts.map((stage) => {
              const widthPct = Math.round((stage.count / maxStageCount) * 100);
              const sharePct =
                applications.length > 0
                  ? Math.round((stage.count / applications.length) * 100)
                  : 0;
              return (
                <div key={stage.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#334155]">
                      {stage.label}
                    </span>
                    <span className="font-mono text-xs text-[#64748b]">
                      <strong className="text-[#0f172a]">{stage.count}</strong>{" "}
                      ({sharePct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${stage.count === 0 ? 0 : Math.max(widthPct, 5)}%`,
                        backgroundColor: stage.accentHex,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card-enterprise p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0f172a]">
                Canais de Captação (UTM)
              </h2>
              <p className="text-xs text-[#64748b]">
                Origem das candidaturas recebidas
              </p>
            </div>
            <TrendingUp className="h-4 w-4 text-[#0284c7]" />
          </div>

          <div className="mt-5 space-y-2.5">
            {channels.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748b]">
                Ainda não há dados de canais registrados.
              </p>
            ) : (
              channels.map((ch) => (
                <div
                  key={ch.key}
                  className="flex items-center justify-between rounded-lg border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2"
                >
                  <div>
                    <p className="text-xs font-bold text-[#0f172a]">
                      {ch.label}
                    </p>
                    <p className="font-mono text-[11px] text-[#64748b]">
                      ?src={ch.key}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-[#2f3e68]">
                      {ch.count}
                    </p>
                    <p className="text-[11px] text-[#64748b]">{ch.pct}%</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card-enterprise p-5 lg:col-span-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#0f172a]">
                Motivos de Encerramento
              </h2>
              <p className="text-xs text-[#64748b]">
                Indicadores de reprovação
              </p>
            </div>
            <PieChart className="h-4 w-4 text-[#64748b]" />
          </div>

          <div className="mt-5 space-y-2.5">
            {rejectionBreakdown.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#64748b]">
                Nenhum motivo estruturado registrado ainda.
              </p>
            ) : (
              rejectionBreakdown.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-[#f1f5f9] bg-[#f8fafc] px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#334155]">
                      {item.label}
                    </span>
                    <span className="shrink-0 rounded bg-[#fff1f2] px-1.5 py-0.5 font-mono text-[11px] font-bold text-[#be123c]">
                      {item.count}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Agenda de Entrevistas + Candidaturas Recentes */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="tms-card lg:col-span-5">
          <div className="tms-card-header">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                Próximas Entrevistas
              </h2>
              <p className="text-xs text-[#64748b]">
                Agenda ativa da equipe de RH e lideranças
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#f1f5f9] p-4">
            {upcomingInterviews.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748b]">
                Nenhuma entrevista futura agendada. Agende direto no card do
                candidato no Kanban.
              </p>
            ) : (
              upcomingInterviews.map((iv) => {
                const app = unwrapOne(iv.application);
                const cand = app ? unwrapOne(app.candidate) : null;
                const job = app ? unwrapOne(app.job) : null;

                return (
                  <div key={iv.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#0f172a]">
                          {cand?.full_name || "Candidato"}
                        </p>
                        <p className="text-[11px] text-[#64748b]">
                          {job?.title} &bull; {iv.interviewer_name}
                        </p>
                      </div>
                      <span className="status-badge badge-info">
                        {iv.format}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <p className="font-mono text-[11px] font-semibold text-[#2f3e68]">
                        {formatDateTimeBR(iv.scheduled_at)}
                      </p>
                      {app?.id && (
                        <a
                          href={`/api/admin/applications/${app.id}/interviews?interviewId=${iv.id}`}
                          className="text-[11px] font-semibold text-[#64748b] hover:text-[#2f3e68] hover:underline"
                        >
                          Baixar .ics
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="tms-card lg:col-span-7">
          <div className="tms-card-header">
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                Candidaturas Recentes
              </h2>
              <p className="text-xs text-[#64748b]">
                Últimas inscrições recebidas no portal
              </p>
            </div>
            <Link
              href="/admin/kanban"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f3e68] hover:underline"
            >
              Ver no Kanban
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-[#f1f5f9] px-4">
            {applications.length === 0 ? (
              <p className="py-10 text-center text-xs text-[#64748b]">
                Nenhuma candidatura registrada ainda.
              </p>
            ) : (
              applications.slice(0, 6).map((app) => {
                const candidate = unwrapOne(app.candidate);
                const job = unwrapOne(app.job);
                const stage = STAGE_MAP[app.stage as ApplicationStage];

                return (
                  <div
                    key={app.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-xs font-bold text-[#0f172a]">
                          {candidate?.full_name || "Candidato"}
                        </p>
                        {app.screening_score !== null &&
                          app.screening_score !== undefined && (
                            <span
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                app.knockout_passed !== false
                                  ? "bg-[#ecfdf5] text-[#047857]"
                                  : "bg-[#fffbeb] text-[#b45309]"
                              }`}
                            >
                              {app.screening_score}%
                            </span>
                          )}
                      </div>
                      <p className="truncate text-[11px] text-[#64748b]">
                        {job?.title || "Vaga"} &bull;{" "}
                        <span className="font-mono">{app.protocol}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: stage?.badgeBg,
                          color: stage?.badgeFg,
                        }}
                      >
                        {stage?.shortLabel}
                      </span>
                      <span className="font-mono text-[11px] text-[#94a3b8]">
                        {formatDateBR(app.created_at)}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

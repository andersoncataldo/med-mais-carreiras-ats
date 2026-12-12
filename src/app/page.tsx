import Link from "next/link";
import { AlertTriangle, ArrowRight, Rss } from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import { JobBoardClient } from "@/components/public/job-board-client";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import type { CompanySettings, Department, Job } from "@/lib/types";

export const dynamic = "force-dynamic";

const PROCESS_STEPS = [
  {
    num: "01",
    title: "Inscrição rápida",
    desc: "Envie seus dados essenciais e currículo em PDF, sem cadastros extensos.",
  },
  {
    num: "02",
    title: "Triagem pelo RH",
    desc: "Avaliamos aderência ao cargo, histórico profissional e perguntas da vaga.",
  },
  {
    num: "03",
    title: "Entrevistas",
    desc: "Conversa inicial com Pessoas & Cultura e entrevista técnica com a liderança da área.",
  },
  {
    num: "04",
    title: "Proposta e retorno",
    desc: "Carta proposta digital com checklist de admissão ou retorno transparente pelo portal.",
  },
];

export default async function CareersHomePage() {
  let allJobs: Job[] = [];
  let departments: Department[] = [];
  let settings: Partial<CompanySettings> | null = null;
  let dbUnavailable = false;

  try {
    const supabase = await createClient();
    const [jobsRes, deptsRes, settingsRes] = await Promise.all([
      supabase
        .from("jobs")
        .select(
          `
          *,
          department:departments ( id, name, slug, is_active )
        `
        )
        .eq("status", "published")
        .or(`closes_at.is.null,closes_at.gt.${new Date().toISOString()}`)
        .order("published_at", { ascending: false }),
      supabase
        .from("departments")
        .select("id, name, slug, is_active")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("company_settings")
        .select("company_name, eyebrow, hero_title, hero_subtitle")
        .eq("id", 1)
        .maybeSingle(),
    ]);

    if (jobsRes.error || deptsRes.error) {
      dbUnavailable = true;
    } else {
      allJobs = (jobsRes.data || []) as Job[];
      departments = (deptsRes.data || []) as Department[];
      settings = settingsRes.data;
    }
  } catch {
    dbUnavailable = true;
  }

  const talentPoolJob = allJobs.find((j) => j.is_talent_pool);
  const openJobs = allJobs.filter((j) => !j.is_talent_pool);
  const totalVacancies = openJobs.reduce(
    (sum, j) => sum + (j.vacancies_count || 1),
    0
  );

  const displayEyebrow = settings?.eyebrow || brand.eyebrow;
  const displayCompany = settings?.company_name || brand.companyName;
  const heroTitle = settings?.hero_title;
  const heroSubtitle =
    settings?.hero_subtitle ||
    "Confira as oportunidades abertas nas áreas de logística, comercial, RCA, compras, financeiro, administrativo e tecnologia.";

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />

      <main className="flex-1">
        {/* Cabeçalho editorial sóbrio no padrão Central Grupo Mais */}
        <section className="border-b border-[#e2e8f0] bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
            <p className="enterprise-eyebrow">{displayEyebrow}</p>
            <h1 className="enterprise-page-title mt-2 max-w-3xl text-3xl sm:text-[2.6rem]">
              {heroTitle &&
              heroTitle !== `Construa sua carreira na ${displayCompany}` ? (
                heroTitle
              ) : (
                <>
                  Trabalhe na{" "}
                  <span className="font-semibold text-[#2f3e68]">
                    {displayCompany}
                  </span>
                </>
              )}
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#475569] sm:text-[15px]">
              {heroSubtitle}
            </p>

            {/* Métricas discretas em linha (sem caixas aninhadas) */}
            <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-[#f1f5f9] pt-5 text-xs text-[#64748b]">
              <div>
                <span className="font-mono text-base font-bold text-[#0f172a]">
                  {openJobs.length}
                </span>{" "}
                vagas abertas
              </div>
              <span className="hidden h-4 w-px bg-[#e2e8f0] sm:inline-block" />
              <div>
                <span className="font-mono text-base font-bold text-[#0f172a]">
                  {totalVacancies}
                </span>{" "}
                posições no total
              </div>
              <span className="hidden h-4 w-px bg-[#e2e8f0] sm:inline-block" />
              <div>
                <span className="font-mono text-base font-bold text-[#0f172a]">
                  {departments.length || 13}
                </span>{" "}
                áreas na distribuidora
              </div>

              <div className="flex flex-wrap items-center gap-2 sm:ml-auto">
                <a href="#vagas" className="btn-primary text-xs">
                  Ver vagas abertas
                </a>
                <Link href="/acompanhar" className="btn-secondary text-xs">
                  Acompanhar inscrição
                </Link>
              </div>
            </div>
          </div>
        </section>

        {dbUnavailable && (
          <div className="mx-auto mt-6 max-w-6xl px-4 sm:px-6">
            <div className="flex items-start gap-3 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-4 text-xs text-[#92400e]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#d97706]" />
              <div>
                <p className="font-bold">
                  Portal temporariamente indisponível
                </p>
                <p className="mt-1">
                  Não foi possível carregar as vagas no momento. Tente
                  novamente em alguns instantes.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mural Editorial de Vagas */}
        <JobBoardClient jobs={openJobs} departments={departments} />

        {/* Banco de Talentos Geral (sóbrio, alinhado à Central) */}
        {talentPoolJob && (
          <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
            <div className="card-enterprise flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f3e68]">
                  Banco de Talentos
                </p>
                <h2 className="mt-1 text-base font-semibold text-[#0f172a]">
                  Não encontrou uma vaga na sua área hoje?
                </h2>
                <p className="mt-1 max-w-2xl text-xs text-[#64748b]">
                  Deixe seu currículo cadastrado em nosso Banco de Talentos.
                  Consultamos essa base antes de abrir novas divulgações
                  externas.
                </p>
              </div>
              <Link
                href={`/vagas/${talentPoolJob.slug}?src=banco_espontaneo`}
                className="btn-primary shrink-0 text-xs"
              >
                Cadastrar currículo
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>
        )}

        {/* Como funciona o processo seletivo */}
        <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                Transparência no Recrutamento
              </p>
              <h2 className="enterprise-page-title mt-1 text-xl sm:text-2xl">
                Como funciona o processo seletivo
              </h2>
            </div>
            <a
              href="/api/public/feed.xml"
              target="_blank"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#2f3e68]"
            >
              <Rss className="h-3.5 w-3.5" />
              Feed XML de vagas
            </a>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PROCESS_STEPS.map((step) => (
              <div
                key={step.num}
                className="rounded-lg border border-[#e2e8f0] bg-white p-4"
              >
                <span className="font-mono text-xs font-bold text-[#2f3e68]">
                  {step.num}
                </span>
                <h3 className="mt-2 text-sm font-semibold text-[#0f172a]">
                  {step.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#64748b]">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <BrandFooter />
    </div>
  );
}

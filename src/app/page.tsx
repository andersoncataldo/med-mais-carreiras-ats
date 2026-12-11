import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  Building2,
  HeartPulse,
  Rss,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import { JobBoardClient } from "@/components/public/job-board-client";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import type { CompanySettings, Department, Job } from "@/lib/types";

export const dynamic = "force-dynamic";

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
  const heroSubtitle =
    settings?.hero_subtitle ||
    "Conectamos saúde, logística e excelência comercial todos os dias. Confira nossas oportunidades abertas e envie sua candidatura em poucos minutos — sem cadastros burocráticos.";

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />

      <main className="flex-1">
        {/* Hero Corporativo */}
        <section className="relative overflow-hidden border-b border-[#e2e8f0] bg-white">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#0c1427] via-[#2f3e68] to-[#6f8f1a]" />
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-18">
            <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-8">
                <p className="enterprise-eyebrow">
                  {displayEyebrow} &bull; Trabalhe Conosco
                </p>
                <h1 className="enterprise-page-title mt-3 text-3xl sm:text-5xl">
                  Construa sua carreira na{" "}
                  <span className="font-semibold text-[#2f3e68]">
                    {displayCompany}
                  </span>
                </h1>
                <p className="mt-4 max-w-2xl text-base text-[#475569]">
                  {heroSubtitle}
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <a href="#vagas" className="btn-primary">
                    Explorar vagas abertas
                    <ArrowDown className="h-4 w-4" />
                  </a>
                  <Link href="/acompanhar" className="btn-secondary">
                    <SearchCheck className="h-4 w-4 text-[#2f3e68]" />
                    Acompanhar minha candidatura
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-4">
                <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#64748b]">
                    Resumo do Portal
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[#e2e8f0] bg-white p-3.5">
                      <p className="font-mono text-2xl font-semibold text-[#2f3e68]">
                        {openJobs.length}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748b]">
                        Processos ativos
                      </p>
                    </div>
                    <div className="rounded-lg border border-[#e2e8f0] bg-white p-3.5">
                      <p className="font-mono text-2xl font-semibold text-[#059669]">
                        {totalVacancies}
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748b]">
                        Posições abertas
                      </p>
                    </div>
                    <div className="col-span-2 rounded-lg border border-[#e2e8f0] bg-white p-3.5">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-mono text-xl font-semibold text-[#0f172a]">
                            {departments.length || 13}
                          </p>
                          <p className="text-xs text-[#64748b]">
                            Áreas na Distribuidora
                          </p>
                        </div>
                        <Building2 className="h-7 w-7 text-[#94a3b8]" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {dbUnavailable && (
          <div className="mx-auto mt-8 max-w-6xl px-4 sm:px-6">
            <div className="flex items-start gap-3 rounded-xl border border-[#d97706]/40 bg-[#fffbeb] p-4 text-sm text-[#92400e]">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#d97706]" />
              <div>
                <p className="font-semibold">
                  Banco Supabase local ainda não está conectado
                </p>
                <p className="mt-1 text-xs leading-relaxed">
                  Abra o <strong>Docker Desktop</strong> e execute{" "}
                  <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[#0f172a]">
                    npm run db:start
                  </code>{" "}
                  para subir o PostgreSQL, Auth e Storage locais.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Mural Interativo de Vagas */}
        <JobBoardClient jobs={openJobs} departments={departments} />

        {/* Banner Banco de Talentos Espontâneo */}
        {talentPoolJob && (
          <section className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
            <div className="flex flex-col items-start justify-between gap-5 rounded-xl border border-[#2f3e68]/25 bg-gradient-to-r from-[#0c1427] to-[#2f3e68] p-6 text-white sm:flex-row sm:items-center sm:p-7">
              <div className="max-w-xl">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#38bdf8]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Inscrição Espontânea Prioritária
                </p>
                <h2 className="mt-1 text-xl font-semibold">
                  Não encontrou uma vaga aberta na sua área hoje?
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Deixe seu currículo em nosso Banco de Talentos Geral. Nosso
                  time consulta essa base antes mesmo de abrir novas vagas
                  externas.
                </p>
              </div>
              <Link
                href={`/vagas/${talentPoolJob.slug}?src=banco_espontaneo`}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-bold text-[#0c1427] shadow-sm hover:bg-[#eef2ff] transition-colors"
              >
                Cadastrar no Banco de Talentos
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </section>
        )}

        {/* Pilares Culturais + Link Feed XML */}
        <section className="mx-auto max-w-6xl px-4 pb-8 pt-6 sm:px-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="card-enterprise p-5">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2f3e68]">
                <HeartPulse className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">
                Impacto real na cadeia da saúde
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748b]">
                Atuamos diariamente para levar medicamentos e produtos de saúde
                com agilidade, rastreabilidade e qualidade para clínicas,
                farmácias e hospitais.
              </p>
            </div>

            <div className="card-enterprise p-5">
              <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#ecfdf5] text-[#059669]">
                <TrendingUp className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[#0f172a]">
                Crescimento e retorno garantido
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#64748b]">
                Zero burocracia na inscrição, feedback transparente em todas as
                finalizações e Carta Proposta Digital com checklist admissional
                online.
              </p>
            </div>

            <div className="card-enterprise flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#f0f9ff] text-[#0284c7]">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-bold text-[#0f172a]">
                  Privacidade LGPD &amp; Feed Aberto
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#64748b]">
                  Seus dados são protegidos com sigilo, e nossas vagas possuem
                  indexação aberta via Google for Jobs e Feed XML para
                  agregadores.
                </p>
              </div>
              <a
                href="/api/public/feed.xml"
                target="_blank"
                className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#2f3e68] hover:underline"
              >
                <Rss className="h-3.5 w-3.5" />
                Feed XML de Vagas (/api/public/feed.xml)
              </a>
            </div>
          </div>
        </section>
      </main>

      <BrandFooter />
    </div>
  );
}

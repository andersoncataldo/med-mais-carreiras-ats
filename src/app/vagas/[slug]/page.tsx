import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  MapPin,
  Share2,
  Sparkles,
  Users,
} from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import { ApplyForm } from "@/components/public/apply-form";
import { createClient } from "@/lib/supabase/server";
import { brand } from "@/lib/brand";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODEL_LABELS,
  type Job,
  type JobQuestion,
} from "@/lib/types";
import { formatCurrencyBRL, formatDateBR } from "@/lib/utils";

export const dynamic = "force-dynamic";

const getPublishedJob = cache(async (slug: string): Promise<Job | null> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("jobs")
    .select(
      `
      *,
      department:departments ( id, name, slug, is_active ),
      questions:job_questions ( * )
    `
    )
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!data) return null;

  const sortedQuestions = ((data.questions || []) as JobQuestion[]).sort(
    (a, b) => a.sort_order - b.sort_order
  );

  return {
    ...(data as Job),
    questions: sortedQuestions,
  };
});

function isJobExpired(closesAt: string | null | undefined): boolean {
  if (!closesAt) return false;
  return new Date(closesAt).getTime() < new Date().getTime();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const job = await getPublishedJob(slug);
  if (!job) {
    return { title: "Vaga não encontrada" };
  }
  return {
    title: `${job.title} — ${job.location_city}/${job.location_state}`,
    description: job.summary,
    openGraph: {
      title: `${job.title} | ${brand.companyName}`,
      description: job.summary,
      type: "website",
    },
  };
}

function renderMultiline(text: string) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const isBulletList = lines.some((l) => l.startsWith("-") || l.startsWith("•"));

  if (isBulletList) {
    return (
      <ul className="space-y-2 text-sm text-[#334155]">
        {lines.map((line, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#2f3e68]" />
            <span>{line.replace(/^[-•]\s*/, "")}</span>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-3 text-sm leading-relaxed text-[#334155]">
      {lines.map((line, i) => (
        <p key={i}>{line}</p>
      ))}
    </div>
  );
}

export default async function JobDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const job = await getPublishedJob(slug);

  if (!job) {
    notFound();
  }

  const expired = isJobExpired(job.closes_at);

  // JSON-LD estruturado para indexação gratuita no Google for Jobs
  const jobPostingJsonLd = {
    "@context": "https://schema.org/",
    "@type": "JobPosting",
    title: job.title,
    description: `${job.summary}\n\n${job.description}\n\nRequisitos:\n${job.requirements}`,
    datePosted: job.published_at || job.created_at,
    ...(job.closes_at ? { validThrough: job.closes_at } : {}),
    employmentType:
      job.employment_type === "clt"
        ? "FULL_TIME"
        : job.employment_type === "estagio"
          ? "INTERN"
          : "CONTRACTOR",
    hiringOrganization: {
      "@type": "Organization",
      name: brand.legalName,
      sameAs: brand.appUrl,
    },
    ...(job.work_model === "remoto"
      ? {
          jobLocationType: "TELECOMMUTE",
          applicantLocationRequirements: {
            "@type": "Country",
            name: "BR",
          },
        }
      : {}),
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: job.location_city,
        addressRegion: job.location_state,
        addressCountry: "BR",
      },
    },
    ...(job.show_salary && (job.salary_min || job.salary_max)
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: "BRL",
            value: {
              "@type": "QuantitativeValue",
              minValue: job.salary_min || job.salary_max,
              maxValue: job.salary_max || job.salary_min,
              unitText: "MONTH",
            },
          },
        }
      : {}),
  };

  const shareText = `Olha essa oportunidade na ${brand.companyName}: ${job.title} (${job.location_city} - ${job.location_state}) ${brand.appUrl}/vagas/${job.slug}`;
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jobPostingJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <BrandHeader />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748b] hover:text-[#2f3e68] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar para todas as vagas
          </Link>

          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbd5e1] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#f1f5f9] transition-colors"
          >
            <Share2 className="h-3.5 w-3.5 text-[#059669]" />
            Compartilhar no WhatsApp
          </a>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Coluna Esquerda: Detalhes da Vaga */}
          <div className="space-y-6 lg:col-span-7">
            <div className="card-enterprise p-6 sm:p-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-[#eef2ff] px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-[#2f3e68]">
                  <Building2 className="h-3.5 w-3.5" />
                  {job.department?.name || "Geral"}
                </span>
                <span className="rounded-full bg-[#f1f5f9] px-3 py-1 text-[11px] font-semibold text-[#334155]">
                  {EMPLOYMENT_TYPE_LABELS[job.employment_type]}
                </span>
                <span className="rounded-full bg-[#f0f9ff] px-3 py-1 text-[11px] font-semibold text-[#0369a1]">
                  {WORK_MODEL_LABELS[job.work_model]}
                </span>
                {job.is_pcd_affirmative && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-3 py-1 text-[11px] font-semibold text-[#047857]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Também para PcD
                  </span>
                )}
              </div>

              <h1 className="enterprise-page-title mt-4 text-2xl sm:text-3xl">
                {job.title}
              </h1>
              <p className="mt-2 text-sm text-[#475569]">{job.summary}</p>

              <div className="mt-5 flex flex-wrap gap-4 border-t border-[#f1f5f9] pt-4 text-xs text-[#64748b]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#94a3b8]" />
                  {job.location_city} - {job.location_state}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-[#94a3b8]" />
                  {job.vacancies_count}{" "}
                  {job.vacancies_count === 1 ? "posição" : "posições"}
                </span>
                {job.published_at && (
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="h-4 w-4 text-[#94a3b8]" />
                    Publicada em {formatDateBR(job.published_at)}
                  </span>
                )}
                {job.show_salary && (job.salary_min || job.salary_max) && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#047857]">
                    <Briefcase className="h-4 w-4" />
                    {job.salary_min && job.salary_max
                      ? `${formatCurrencyBRL(job.salary_min)} a ${formatCurrencyBRL(job.salary_max)}`
                      : formatCurrencyBRL(job.salary_min || job.salary_max)}
                  </span>
                )}
              </div>
            </div>

            <div className="card-enterprise space-y-6 p-6 sm:p-7">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68] mb-3">
                  Sobre a oportunidade
                </h2>
                {renderMultiline(job.description)}
              </div>

              <div className="border-t border-[#f1f5f9] pt-6">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68] mb-3">
                  Requisitos e qualificações
                </h2>
                {renderMultiline(job.requirements)}
              </div>

              {job.differentials && (
                <div className="border-t border-[#f1f5f9] pt-6">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68] mb-3">
                    Diferenciais
                  </h2>
                  {renderMultiline(job.differentials)}
                </div>
              )}

              {job.benefits && (
                <div className="border-t border-[#f1f5f9] pt-6">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#059669] mb-3">
                    Benefícios e estrutura
                  </h2>
                  {renderMultiline(job.benefits)}
                </div>
              )}
            </div>
          </div>

          {/* Coluna Direita: Formulário de Candidatura */}
          <div className="lg:sticky lg:top-24 lg:col-span-5">
            {expired && job.closes_at ? (
              <div className="card-enterprise p-6 text-center space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#b45309]">
                  Prazo encerrado
                </p>
                <h2 className="text-base font-semibold text-[#0f172a]">
                  Inscrições encerradas em {formatDateBR(job.closes_at)}
                </h2>
                <p className="text-xs leading-relaxed text-[#64748b]">
                  Esta oportunidade atingiu a data limite de recebimento de
                  currículos. Confira outras vagas abertas ou cadastre seu
                  perfil no nosso Banco de Talentos.
                </p>
                <Link href="/#vagas" className="btn-primary inline-flex text-xs">
                  Ver outras oportunidades
                </Link>
              </div>
            ) : (
              <ApplyForm
                jobId={job.id}
                jobTitle={job.title}
                questions={job.questions || []}
              />
            )}
          </div>
        </div>
      </main>

      <BrandFooter />
    </div>
  );
}

"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileCheck2,
  HeartHandshake,
  Loader2,
  MapPin,
  PartyPopper,
  Search,
  Sparkles,
} from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import {
  PIPELINE_STAGES,
  STAGE_MAP,
  type ApplicationStage,
} from "@/lib/types";
import { brand } from "@/lib/brand";
import { formatDateBR, formatDateTimeBR } from "@/lib/utils";

interface TrackResult {
  protocol: string;
  firstName: string;
  stage: ApplicationStage;
  candidate_feedback: string | null;
  keep_in_talent_pool: boolean;
  offer: {
    token: string;
    status: "sent" | "accepted" | "declined" | "expired";
    start_date: string;
  } | null;
  otherApplications: {
    protocol: string;
    stage: ApplicationStage;
    created_at: string;
    jobTitle: string;
  }[];
  created_at: string;
  updated_at: string;
  job: {
    title: string;
    slug: string;
    location_city: string;
    location_state: string;
    department?: { name: string } | null;
  };
  events: {
    event_type: string;
    to_stage: ApplicationStage | null;
    created_at: string;
  }[];
}

const PROGRESS_STAGES: ApplicationStage[] = [
  "inscrito",
  "triagem",
  "entrevista_rh",
  "entrevista_gestor",
  "proposta",
  "contratado",
];

function TrackContent() {
  const searchParams = useSearchParams();
  const initialProtocol = (searchParams.get("protocolo") || "").toUpperCase();
  const initialEmail = searchParams.get("email") || "";
  const [protocol, setProtocol] = useState(initialProtocol);
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResult | null>(null);

  async function runLookup(p: string, e: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(
        `/api/public/track?protocol=${encodeURIComponent(p)}&email=${encodeURIComponent(e)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setResult(null);
        setError(data.error || "Não foi possível consultar sua candidatura.");
        return;
      }
      setResult(data);
    } catch {
      setError("Erro de conexão ao consultar protocolo.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!initialProtocol || !initialEmail) return;
    let cancelled = false;
    fetch(
      `/api/public/track?protocol=${encodeURIComponent(initialProtocol)}&email=${encodeURIComponent(initialEmail)}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) {
          setResult(null);
          setError(data.error || "Não foi possível consultar sua candidatura.");
        } else {
          setError(null);
          setResult(data);
        }
      })
      .catch(() => {
        if (!cancelled) setError("Erro de conexão ao consultar protocolo.");
      });
    return () => {
      cancelled = true;
    };
  }, [initialProtocol, initialEmail]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    runLookup(protocol, email);
  }

  const currentStageMeta = result ? STAGE_MAP[result.stage] : null;
  const activeIndex = result ? PROGRESS_STAGES.indexOf(result.stage) : -1;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <p className="enterprise-eyebrow">Portal do Candidato</p>
        <h1 className="enterprise-page-title mt-2 text-3xl">
          Acompanhe sua candidatura
        </h1>
        <p className="mt-2 text-sm text-[#64748b]">
          Consulte a etapa atual, mensagens de feedback do RH e sua Carta
          Proposta Digital.
        </p>
      </div>

      <div className="card-enterprise p-6">
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 gap-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-5">
            <label className="form-label" htmlFor="protocol">
              Protocolo <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="protocol"
              type="text"
              required
              value={protocol}
              onChange={(e) => setProtocol(e.target.value.toUpperCase())}
              placeholder="Ex.: MMS-2026-1001"
              className="form-input font-mono uppercase"
            />
          </div>
          <div className="sm:col-span-5">
            <label className="form-label" htmlFor="track_email">
              E-mail da candidatura <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="track_email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              className="form-input"
            />
          </div>
          <div className="flex items-end sm:col-span-2">
            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Search className="h-4 w-4" />
                  Buscar
                </>
              )}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#e11d48]/30 bg-[#fff1f2] p-3 text-xs font-medium text-[#be123c]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {result && currentStageMeta && (
        <div className="space-y-5 mt-6">
          {/* Card Principal do Status */}
          <div className="card-enterprise p-6 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f1f5f9] pb-5">
              <div>
                <p className="text-xs font-semibold text-[#64748b]">
                  Olá, {result.firstName} &bull; Protocolo{" "}
                  <span className="font-mono text-[#2f3e68]">
                    {result.protocol}
                  </span>
                </p>
                <h2 className="mt-1 text-xl font-semibold text-[#0f172a]">
                  {result.job.title}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#64748b]">
                  {result.job.department?.name && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" />
                      {result.job.department.name}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {result.job.location_city} - {result.job.location_state}
                  </span>
                </div>
              </div>

              <span
                className="rounded-full px-3.5 py-1.5 text-xs font-bold"
                style={{
                  backgroundColor: currentStageMeta.badgeBg,
                  color: currentStageMeta.badgeFg,
                }}
              >
                {currentStageMeta.label}
              </span>
            </div>

            {/* Banner especial: Carta Proposta Digital (respeitando status real!) */}
            {result.offer && (
              <div
                className={`mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 ${
                  result.offer.status === "declined"
                    ? "border-[#fecdd3] bg-[#fff1f2]"
                    : result.offer.status === "expired"
                      ? "border-[#cbd5e1] bg-[#f8fafc]"
                      : "border-[#a7f3d0] bg-[#ecfdf5]"
                }`}
              >
                <div className="flex items-start gap-3">
                  <PartyPopper
                    className={`mt-0.5 h-5 w-5 shrink-0 ${
                      result.offer.status === "declined"
                        ? "text-[#be123c]"
                        : result.offer.status === "expired"
                          ? "text-[#64748b]"
                          : "text-[#059669]"
                    }`}
                  />
                  <div>
                    <p
                      className={`text-sm font-bold ${
                        result.offer.status === "declined"
                          ? "text-[#9f1239]"
                          : result.offer.status === "expired"
                            ? "text-[#334155]"
                            : "text-[#065f46]"
                      }`}
                    >
                      {result.offer.status === "accepted"
                        ? "Proposta Aceita & Checklist Pré-Admissional Disponível!"
                        : result.offer.status === "declined"
                          ? "Carta Proposta Declinada"
                          : result.offer.status === "expired"
                            ? "Carta Proposta Expirada"
                            : "Você recebeu uma Carta Proposta Oficial!"}
                    </p>
                    <p
                      className={`mt-0.5 text-xs ${
                        result.offer.status === "declined"
                          ? "text-[#be123c]"
                          : result.offer.status === "expired"
                            ? "text-[#64748b]"
                            : "text-[#047857]"
                      }`}
                    >
                      Previsão de início: {formatDateBR(result.offer.start_date)}
                    </p>
                  </div>
                </div>
                <Link
                  href={`/proposta/${result.offer.token}`}
                  className={`text-xs ${
                    result.offer.status === "declined" ||
                    result.offer.status === "expired"
                      ? "btn-secondary"
                      : "btn-primary !bg-[#059669] hover:!bg-[#047857]"
                  }`}
                >
                  <FileCheck2 className="h-4 w-4" />
                  {result.offer.status === "accepted"
                    ? "Abrir Checklist Admissional"
                    : result.offer.status === "sent"
                      ? "Abrir Carta Proposta"
                      : "Ver detalhes da Proposta"}
                </Link>
              </div>
            )}

            {/* Feedback Oficial Humanizado do RH (em caso de encerramento, banco de talentos ou aprovação) */}
            {result.candidate_feedback ? (
              <div
                className={`mt-5 rounded-xl border p-4 ${
                  result.stage === "reprovado" ||
                  result.stage === "banco_talentos"
                    ? "border-[#cbd5e1] bg-[#f8fafc]"
                    : "border-[#a7f3d0] bg-[#ecfdf5]/60"
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                  <HeartHandshake className="h-4 w-4" />
                  Retorno Oficial da Equipe de Pessoas &amp; Cultura
                </div>
                <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                  {result.candidate_feedback}
                </p>
                {(result.stage === "reprovado" ||
                  result.stage === "banco_talentos") &&
                  result.keep_in_talent_pool && (
                    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-3 py-1 text-[11px] font-semibold text-[#2f3e68]">
                      <Sparkles className="h-3 w-3" />
                      Seu perfil permanece ativo em nosso Banco de Talentos
                      prioritário
                    </p>
                  )}
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-[#f8fafc] p-3.5 text-xs text-[#334155]">
                {currentStageMeta.description}
              </p>
            )}

            {/* Barra visual de etapas principais */}
            {activeIndex >= 0 && (
              <div className="mt-6">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Jornada do Processo
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-6">
                  {PROGRESS_STAGES.map((stageId, idx) => {
                    const meta = STAGE_MAP[stageId];
                    const done = idx <= activeIndex;
                    return (
                      <div
                        key={stageId}
                        className={`rounded-xl border p-2.5 text-center transition-colors ${
                          done
                            ? "border-[#2f3e68] bg-[#eef2ff] text-[#2f3e68]"
                            : "border-[#e2e8f0] bg-white text-[#94a3b8]"
                        }`}
                      >
                        <CheckCircle2
                          className={`mx-auto h-4 w-4 ${done ? "text-[#2f3e68]" : "text-[#cbd5e1]"}`}
                        />
                        <p className="mt-1 text-[11px] font-semibold leading-tight">
                          {meta.shortLabel}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Histórico de atualizações */}
            {result.events.length > 0 && (
              <div className="mt-6 border-t border-[#f1f5f9] pt-5">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                  Histórico de Atualizações
                </p>
                <ul className="space-y-2.5">
                  {result.events.map((ev, idx) => {
                    const stageLabel = ev.to_stage
                      ? PIPELINE_STAGES.find((s) => s.id === ev.to_stage)
                          ?.label || ev.to_stage
                      : ev.event_type === "offer_sent"
                        ? "Carta Proposta enviada"
                        : ev.event_type === "offer_accepted"
                          ? "Carta Proposta aceita pelo candidato"
                          : "Atualização registrada";
                    return (
                      <li
                        key={idx}
                        className="flex items-center justify-between text-xs text-[#475569]"
                      >
                        <span className="inline-flex items-center gap-2 font-medium text-[#0f172a]">
                          <Clock className="h-3.5 w-3.5 text-[#94a3b8]" />
                          {stageLabel}
                        </span>
                        <span className="font-mono text-[11px] text-[#64748b]">
                          {formatDateTimeBR(ev.created_at)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* Outras candidaturas do mesmo e-mail */}
          {result.otherApplications.length > 0 && (
            <div className="card-enterprise p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                Suas outras candidaturas na {brand.companyName}
              </p>
              <div className="mt-3 divide-y divide-[#f1f5f9]">
                {result.otherApplications.map((other) => {
                  const st = STAGE_MAP[other.stage];
                  return (
                    <button
                      key={other.protocol}
                      type="button"
                      onClick={() => {
                        setProtocol(other.protocol);
                        runLookup(other.protocol, email);
                      }}
                      className="flex w-full items-center justify-between py-2.5 text-left hover:bg-[#f8fafc] cursor-pointer"
                    >
                      <div>
                        <p className="text-xs font-bold text-[#0f172a]">
                          {other.jobTitle}
                        </p>
                        <p className="font-mono text-[11px] text-[#64748b]">
                          {other.protocol} &bull; {formatDateBR(other.created_at)}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-2">
                        <span
                          className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: st?.badgeBg,
                            color: st?.badgeFg,
                          }}
                        >
                          {st?.shortLabel}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#94a3b8]" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default function TrackPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center p-12 text-sm text-[#64748b]">
            Carregando consulta...
          </div>
        }
      >
        <TrackContent />
      </Suspense>
      <BrandFooter />
    </div>
  );
}

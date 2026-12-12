"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  Loader2,
  MapPin,
  PartyPopper,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import {
  EMPLOYMENT_TYPE_LABELS,
  WORK_MODEL_LABELS,
  type EmploymentType,
  type OnboardingItem,
  type WorkModel,
} from "@/lib/types";
import { brand } from "@/lib/brand";
import { formatCurrencyBRL, formatDateBR } from "@/lib/utils";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toast, type ToastMessage } from "@/components/ui/toast";

interface PublicOfferPayload {
  id: string;
  token: string;
  salary_amount: number;
  employment_type: EmploymentType;
  work_schedule: string;
  start_date: string;
  benefits_summary: string;
  welcome_message: string | null;
  expires_at: string;
  status: "sent" | "accepted" | "declined" | "expired";
  candidate_response_notes: string | null;
  onboarding_checklist: OnboardingItem[];
  responded_at: string | null;
  application: {
    id: string;
    protocol: string;
    stage: string;
    candidate: { full_name: string; email: string };
    job: {
      title: string;
      location_city: string;
      location_state: string;
      work_model: WorkModel;
      department?: { name: string } | null;
    };
  };
}

export default function OfferLetterPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [offer, setOffer] = useState<PublicOfferPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmDeclineOpen, setConfirmDeclineOpen] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  function showToast(type: ToastMessage["type"], text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  useEffect(() => {
    fetch(`/api/public/offers/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Proposta não encontrada.");
          return;
        }
        const raw = data.offer;
        const app = Array.isArray(raw.application)
          ? raw.application[0]
          : raw.application;
        const cand = Array.isArray(app.candidate)
          ? app.candidate[0]
          : app.candidate;
        const job = Array.isArray(app.job) ? app.job[0] : app.job;
        const dept = job?.department
          ? Array.isArray(job.department)
            ? job.department[0]
            : job.department
          : null;

        setOffer({
          ...raw,
          application: {
            ...app,
            candidate: cand,
            job: { ...job, department: dept },
          },
        });
      })
      .catch(() => setError("Erro de conexão ao carregar a proposta."))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleRespond(action: "accept" | "decline") {
    if (!offer) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/public/offers/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, notes }),
      });
      const data = await res.json();
      if (res.ok) {
        setOffer((prev) =>
          prev
            ? {
                ...prev,
                status: data.status,
                responded_at: new Date().toISOString(),
              }
            : prev
        );
        showToast(
          "success",
          action === "accept"
            ? "Proposta aceita com sucesso!"
            : "Resposta registrada."
        );
      } else {
        showToast("error", data.error || "Não foi possível registrar resposta.");
      }
    } catch {
      showToast("error", "Erro de conexão. Tente novamente.");
    } finally {
      setSubmitting(false);
      setConfirmDeclineOpen(false);
    }
  }

  async function toggleChecklist(itemId: string) {
    if (!offer || submitting) return;
    const prevChecklist = offer.onboarding_checklist;
    const updated = prevChecklist.map((item) =>
      item.id === itemId ? { ...item, done: !item.done } : item
    );
    setSubmitting(true);
    setOffer({ ...offer, onboarding_checklist: updated });
    try {
      const res = await fetch(`/api/public/offers/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "checklist", checklist: updated }),
      });
      if (!res.ok) {
        setOffer((cur) =>
          cur ? { ...cur, onboarding_checklist: prevChecklist } : cur
        );
        showToast("error", "Não foi possível salvar o checklist.");
      }
    } catch {
      setOffer((cur) =>
        cur ? { ...cur, onboarding_checklist: prevChecklist } : cur
      );
      showToast("error", "Erro de conexão ao salvar checklist.");
    } finally {
      setSubmitting(false);
    }
  }

  const completedDocs =
    offer?.onboarding_checklist.filter((i) => i.done).length || 0;
  const totalDocs = offer?.onboarding_checklist.length || 0;

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        {loading ? (
          <div className="card-enterprise flex items-center justify-center gap-2 p-16 text-sm text-[#64748b]">
            <Loader2 className="h-5 w-5 animate-spin text-[#2f3e68]" />
            Carregando Carta Proposta Oficial...
          </div>
        ) : error || !offer ? (
          <div className="card-enterprise p-10 text-center">
            <AlertCircle className="mx-auto h-10 w-10 text-[#be123c]" />
            <h1 className="mt-3 text-lg font-bold text-[#0f172a]">
              Link indisponível
            </h1>
            <p className="mt-1 text-xs text-[#64748b]">{error}</p>
            <Link href="/" className="btn-primary mt-5">
              Ir para o Portal de Carreiras
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Timbre Corporativo da Carta Proposta */}
            <div className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-sm">
              <div className="h-1.5 bg-gradient-to-r from-[#0c1427] via-[#2f3e68] to-[#059669]" />
              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#f1f5f9] pb-6">
                  <div>
                    <p className="enterprise-eyebrow">
                      CARTA PROPOSTA OFICIAL &bull; {brand.eyebrow}
                    </p>
                    <h1 className="enterprise-page-title mt-1.5 text-2xl sm:text-3xl">
                      Parabéns,{" "}
                      <span className="font-semibold text-[#2f3e68]">
                        {offer.application.candidate.full_name}
                      </span>
                      !
                    </h1>
                    <p className="mt-1 text-xs text-[#64748b]">
                      Protocolo{" "}
                      <span className="font-mono font-semibold text-[#0f172a]">
                        {offer.application.protocol}
                      </span>{" "}
                      &bull; {brand.legalName} (CNPJ {brand.cnpj})
                    </p>
                  </div>

                  <span
                    className={`status-badge ${
                      offer.status === "accepted"
                        ? "badge-success"
                        : offer.status === "declined"
                          ? "badge-danger"
                          : offer.status === "expired"
                            ? "badge-warning"
                            : "badge-info"
                    }`}
                  >
                    {offer.status === "accepted"
                      ? "Proposta Aceita"
                      : offer.status === "declined"
                        ? "Proposta Declinada"
                        : offer.status === "expired"
                          ? "Proposta Expirada"
                          : "Aguardando Seu Aceite"}
                  </span>
                </div>

                {/* Mensagem de Boas-vindas */}
                <div className="mt-6 rounded-lg bg-[#f8fafc] p-4 text-sm leading-relaxed text-[#334155]">
                  {offer.welcome_message ||
                    `É com grande alegria que convidamos você para integrar o time da ${brand.companyName}! Ficamos muito entusiasmados com sua trajetória durante o processo seletivo e acreditamos que você fará grande diferença conosco.`}
                </div>

                {/* Grade de Condições da Proposta */}
                <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div className="rounded-lg border border-[#e2e8f0] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                      Cargo &amp; Área
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#0f172a]">
                      {offer.application.job.title}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#64748b]">
                      <Building2 className="h-3.5 w-3.5" />
                      {offer.application.job.department?.name || "Geral"} &bull;{" "}
                      {WORK_MODEL_LABELS[offer.application.job.work_model]}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e2e8f0] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                      Remuneração Mensal &amp; Regime
                    </p>
                    <p className="mt-1 font-mono text-lg font-extrabold text-[#047857]">
                      {formatCurrencyBRL(offer.salary_amount, {
                        showCents: true,
                      })}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#64748b]">
                      <Briefcase className="h-3.5 w-3.5" />
                      Contrato {EMPLOYMENT_TYPE_LABELS[offer.employment_type]}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e2e8f0] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                      Previsão de Início
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#0f172a]">
                      <Calendar className="h-4 w-4 text-[#2f3e68]" />
                      {formatDateBR(offer.start_date)}
                    </p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-[#64748b]">
                      <MapPin className="h-3.5 w-3.5" />
                      {offer.application.job.location_city} -{" "}
                      {offer.application.job.location_state}
                    </p>
                  </div>

                  <div className="rounded-lg border border-[#e2e8f0] p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                      Jornada / Escala
                    </p>
                    <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#0f172a]">
                      <Clock className="h-4 w-4 text-[#2f3e68]" />
                      {offer.work_schedule}
                    </p>
                    {offer.status === "sent" && offer.expires_at && (
                      <p className="mt-1 text-[11px] font-semibold text-[#b45309]">
                        Válida até {formatDateBR(offer.expires_at)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Benefícios */}
                <div className="mt-5 rounded-lg border border-[#e2e8f0] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f3e68]">
                    Pacote de Benefícios &amp; Estrutura
                  </p>
                  <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-[#334155]">
                    {offer.benefits_summary}
                  </p>
                </div>

                {/* Bloco de Aceite ou Status */}
                {offer.status === "sent" && (
                  <div className="mt-6 space-y-3 border-t border-[#f1f5f9] pt-6">
                    <label className="form-label" htmlFor="candidate-notes">
                      Observação opcional para o RH (ex.: confirmação de data de
                      início)
                    </label>
                    <input
                      id="candidate-notes"
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Ex.: Confirmo disponibilidade para iniciar na data combinada!"
                      className="form-input text-xs"
                    />
                    <div className="flex flex-col gap-2.5 pt-2 sm:flex-row">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleRespond("accept")}
                        className="btn-primary flex-1 !bg-[#059669] hover:!bg-[#047857]"
                      >
                        {submitting ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Aceitar Proposta Oficial
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => setConfirmDeclineOpen(true)}
                        className="btn-danger-outline justify-center px-4 py-2.5"
                      >
                        <XCircle className="h-4 w-4" />
                        Declinar Proposta
                      </button>
                    </div>
                  </div>
                )}

                {offer.status === "expired" && (
                  <div className="mt-6 rounded-lg border border-[#fde68a] bg-[#fffbeb] p-4 text-xs text-[#92400e]">
                    O prazo de resposta desta carta proposta expirou em{" "}
                    <strong>{formatDateBR(offer.expires_at)}</strong>. Caso
                    ainda tenha interesse, entre em contato com a equipe de RH.
                  </div>
                )}

                {offer.status === "accepted" && (
                  <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] p-4 text-xs text-[#065f46]">
                    <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-[#059669]" />
                    <div>
                      <p className="text-sm font-bold">
                        Seja muito bem-vindo(a) à {brand.companyName}!
                      </p>
                      <p className="mt-0.5">
                        Seu aceite foi registrado oficialmente em nosso sistema.
                        Utilize o checklist abaixo para organizar seus
                        documentos admissionais — o RH acompanha seu progresso
                        em tempo real.
                      </p>
                    </div>
                  </div>
                )}

                {offer.status === "declined" && (
                  <div className="mt-6 rounded-xl border border-[#fecdd3] bg-[#fff1f2] p-4 text-xs text-[#be123c]">
                    Registramos sua decisão de declinar a proposta. Agradecemos
                    sua transparência e mantemos as portas abertas no Grupo
                    Mais!
                  </div>
                )}
              </div>
            </div>

            {/* Checklist Pré-Admissional Interativo (exibido após aceite) */}
            {offer.status === "accepted" && (
              <div className="tms-card">
                <div className="tms-card-header">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ecfdf5] text-[#059669]">
                      <ClipboardList className="h-4 w-4" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                        Checklist de Documentos Pré-Admissionais
                      </h2>
                      <p className="text-xs text-[#64748b]">
                        Marque os documentos conforme for separando para envio
                        ao Departamento Pessoal.
                      </p>
                    </div>
                  </div>
                  <span className="status-badge badge-success">
                    {completedDocs}/{totalDocs} prontos
                  </span>
                </div>

                <div className="divide-y divide-[#f1f5f9] p-4">
                  {offer.onboarding_checklist.map((item) => (
                    <label
                      key={item.id}
                      className="flex cursor-pointer items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={item.done}
                          onChange={() => toggleChecklist(item.id)}
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
                        />
                        <span
                          className={`text-xs font-semibold ${
                            item.done
                              ? "line-through text-[#94a3b8]"
                              : "text-[#0f172a]"
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                      <span
                        className={`status-badge ${
                          item.done ? "badge-success" : "badge-neutral"
                        }`}
                      >
                        {item.done ? "Separado" : "Pendente"}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <p className="flex items-center justify-center gap-1.5 text-xs text-[#64748b]">
              <ShieldCheck className="h-4 w-4 text-[#059669]" />
              Documento digital autenticado pelo portal oficial de carreiras{" "}
              {brand.legalName}.
            </p>
          </div>
        )}
      </main>

      <BrandFooter />
      <ConfirmDialog
        open={confirmDeclineOpen}
        title="Confirmar recusa da proposta"
        description="Tem certeza de que deseja declinar esta Carta Proposta Oficial? A equipe de RH será notificada imediatamente."
        confirmLabel="Confirmar recusa"
        loading={submitting}
        onConfirm={() => handleRespond("decline")}
        onCancel={() => setConfirmDeclineOpen(false)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

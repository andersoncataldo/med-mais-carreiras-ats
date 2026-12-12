"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusiness,
  Download,
  FileCheck2,
  FileText,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  Trash2,
  UploadCloud,
  User,
} from "lucide-react";
import {
  STAGE_MAP,
  type ApplicationStage,
  type Candidate,
} from "@/lib/types";
import { formatDateBR } from "@/lib/utils";
import { UF_OPTIONS } from "@/lib/constants";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toast, type ToastMessage } from "@/components/ui/toast";

export interface CandidateApplicationSummary {
  id: string;
  protocol: string;
  stage: ApplicationStage;
  candidate_feedback: string | null;
  keep_in_talent_pool: boolean;
  created_at: string;
  job: {
    title: string;
    slug: string;
    location_city: string;
    location_state: string;
    department?: { name: string } | null;
  } | null;
  offer: {
    token: string;
    status: "sent" | "accepted" | "declined" | "expired";
    start_date: string;
  } | null;
}

interface CandidatePortalClientProps {
  userEmail: string;
  initialCandidate: Candidate | null;
  applications: CandidateApplicationSummary[];
}

export function CandidatePortalClient({
  userEmail,
  initialCandidate,
  applications,
}: CandidatePortalClientProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"candidaturas" | "perfil" | "privacidade">(
    "candidaturas"
  );

  const [fullName, setFullName] = useState(initialCandidate?.full_name || "");
  const [phone, setPhone] = useState(initialCandidate?.phone || "");
  const [city, setCity] = useState(initialCandidate?.city || "Goiânia");
  const [state, setState] = useState(initialCandidate?.state || "GO");
  const [linkedinUrl, setLinkedinUrl] = useState(
    initialCandidate?.linkedin_url || ""
  );
  const [summary, setSummary] = useState(
    initialCandidate?.professional_summary || ""
  );
  const [isPcd, setIsPcd] = useState(initialCandidate?.is_pcd ?? false);
  const [savedResumeName, setSavedResumeName] = useState(
    initialCandidate?.resume_filename || null
  );
  const [newResumeFile, setNewResumeFile] = useState<File | null>(null);

  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busyLgpd, setBusyLgpd] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  function showToast(type: ToastMessage["type"], text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4500);
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append("full_name", fullName);
      formData.append("phone", phone);
      formData.append("city", city);
      formData.append("state", state);
      formData.append("linkedin_url", linkedinUrl);
      formData.append("professional_summary", summary);
      formData.append("is_pcd", String(isPcd));
      if (newResumeFile) {
        formData.append("resume", newResumeFile);
      }

      const res = await fetch("/api/candidate/profile", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Não foi possível salvar seu perfil.");
        return;
      }

      if (data.candidate?.resume_filename) {
        setSavedResumeName(data.candidate.resume_filename);
      }
      setNewResumeFile(null);
      showToast(
        "success",
        "Perfil atualizado! Seus dados já ficam prontos para inscrições em 1 clique."
      );
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleExportMyData() {
    setBusyLgpd(true);
    try {
      const res = await fetch("/api/candidate/lgpd");
      const data = await res.json();
      if (!res.ok) {
        showToast("error", data.error || "Erro ao exportar dados.");
        return;
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `meus-dados-med-mais.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("success", "Relatório LGPD baixado em JSON.");
    } finally {
      setBusyLgpd(false);
    }
  }

  async function handleRequestDeletion() {
    setBusyLgpd(true);
    try {
      const res = await fetch("/api/candidate/lgpd", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        showToast("success", data.message);
      } else {
        showToast("error", data.error || "Não foi possível registrar pedido.");
      }
    } finally {
      setBusyLgpd(false);
      setConfirmDeleteOpen(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do candidato */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="enterprise-eyebrow">Área do Candidato</p>
          <h1 className="enterprise-page-title mt-1 text-2xl sm:text-3xl">
            Olá, {fullName.split(" ")[0] || userEmail.split("@")[0]}
          </h1>
          <p className="mt-0.5 text-xs text-[#64748b]">{userEmail}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/#vagas" className="btn-primary text-xs">
            Ver vagas abertas
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="btn-danger-outline"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </div>

      {/* Abas estilo Central */}
      <div className="ds-abas" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "candidaturas"}
          onClick={() => setTab("candidaturas")}
          className="ds-aba"
        >
          <BriefcaseBusiness className="h-4 w-4" />
          Minhas Candidaturas ({applications.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "perfil"}
          onClick={() => setTab("perfil")}
          className="ds-aba"
        >
          <User className="h-4 w-4" />
          Meu Perfil &amp; Currículo
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "privacidade"}
          onClick={() => setTab("privacidade")}
          className="ds-aba"
        >
          <ShieldCheck className="h-4 w-4" />
          Privacidade (LGPD)
        </button>
      </div>

      {/* ABA 1: MINHAS CANDIDATURAS */}
      {tab === "candidaturas" && (
        <div className="space-y-3">
          {applications.length === 0 ? (
            <div className="card-enterprise p-10 text-center">
              <p className="text-sm font-semibold text-[#0f172a]">
                Você ainda não se candidatou a nenhuma vaga
              </p>
              <p className="mt-1 text-xs text-[#64748b]">
                Complete seu perfil e currículo para se inscrever em 1 clique
                nas oportunidades abertas.
              </p>
              <Link href="/#vagas" className="btn-primary mt-4 text-xs">
                Explorar vagas abertas
              </Link>
            </div>
          ) : (
            applications.map((app) => {
              const st = STAGE_MAP[app.stage];
              return (
                <div key={app.id} className="card-enterprise p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] font-semibold text-[#2f3e68]">
                        {app.protocol} · Inscrito em {formatDateBR(app.created_at)}
                      </p>
                      <h2 className="mt-0.5 text-base font-semibold text-[#0f172a]">
                        {app.job?.title || "Oportunidade"}
                      </h2>
                      <p className="text-xs text-[#64748b]">
                        {app.job?.department?.name || "Geral"} ·{" "}
                        {app.job?.location_city}/{app.job?.location_state}
                      </p>
                    </div>
                    <span
                      className="rounded-full px-3 py-1 text-xs font-bold"
                      style={{ backgroundColor: st.badgeBg, color: st.badgeFg }}
                    >
                      {st.label}
                    </span>
                  </div>

                  {app.candidate_feedback && (
                    <div className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-3 text-xs leading-relaxed text-[#334155]">
                      <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#2f3e68]">
                        Retorno da equipe de RH
                      </p>
                      {app.candidate_feedback}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
                    <Link
                      href={`/acompanhar?protocolo=${encodeURIComponent(app.protocol)}&email=${encodeURIComponent(userEmail)}`}
                      className="text-xs font-semibold text-[#2f3e68] hover:underline"
                    >
                      Ver linha do tempo completa
                    </Link>

                    {app.offer && (
                      <Link
                        href={`/proposta/${app.offer.token}`}
                        className={
                          app.offer.status === "declined" ||
                          app.offer.status === "expired"
                            ? "btn-secondary min-h-8 px-3 py-1 text-xs"
                            : "btn-primary min-h-8 !bg-[#059669] hover:!bg-[#047857] px-3 py-1 text-xs"
                        }
                      >
                        <FileCheck2 className="h-3.5 w-3.5" />
                        {app.offer.status === "accepted"
                          ? "Checklist Pré-Admissional"
                          : app.offer.status === "declined"
                            ? "Proposta Declinada"
                            : app.offer.status === "expired"
                              ? "Proposta Expirada"
                              : "Abrir Carta Proposta"}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ABA 2: MEU PERFIL & CURRÍCULO */}
      {tab === "perfil" && (
        <form onSubmit={handleSaveProfile} className="card-enterprise p-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="form-label">Nome completo</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">WhatsApp / Telefone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">Cidade</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">UF</label>
              <select
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="form-input"
              >
                {UF_OPTIONS.map((uf) => (
                  <option key={uf} value={uf}>
                    {uf}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="form-label">LinkedIn ou Portfólio</label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              placeholder="https://linkedin.com/in/seu-perfil"
              className="form-input"
            />
          </div>

          <div>
            <label className="form-label">Resumo profissional</label>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Descreva suas principais experiências e área de interesse..."
              className="form-input min-h-[84px] py-2"
            />
          </div>

          <div>
            <label className="form-label">Currículo padrão em PDF (até 5 MB)</label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-[#cbd5e1] bg-[#f8fafc] p-4 text-center hover:border-[#2f3e68]">
              {newResumeFile ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#2f3e68]">
                  <FileText className="h-4 w-4" />
                  Novo arquivo: {newResumeFile.name}
                </span>
              ) : savedResumeName ? (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#047857]">
                  <FileText className="h-4 w-4" />
                  Currículo salvo: {savedResumeName} (clique para substituir)
                </span>
              ) : (
                <>
                  <UploadCloud className="h-5 w-5 text-[#64748b]" />
                  <span className="mt-1 text-xs font-semibold text-[#334155]">
                    Anexar currículo PDF para reaproveitar em todas as vagas
                  </span>
                </>
              )}
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    showToast("error", "O currículo PDF deve ter no máximo 5 MB.");
                    e.target.value = "";
                    return;
                  }
                  setNewResumeFile(file);
                }}
              />
            </label>
          </div>

          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#334155]">
            <input
              type="checkbox"
              checked={isPcd}
              onChange={(e) => setIsPcd(e.target.checked)}
              className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
            />
            Sou Pessoa com Deficiência (PcD)
          </label>

          <div className="flex justify-end pt-2">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Salvar perfil
            </button>
          </div>
        </form>
      )}

      {/* ABA 3: PRIVACIDADE LGPD */}
      {tab === "privacidade" && (
        <div className="card-enterprise p-6 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-[#0f172a]">
              Controle dos seus dados pessoais (LGPD)
            </h2>
            <p className="mt-1 text-xs text-[#64748b]">
              Exporte uma cópia completa dos seus dados cadastrados ou solicite
              a anonimização e remoção definitiva do seu currículo.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busyLgpd}
              onClick={handleExportMyData}
              className="btn-secondary text-xs"
            >
              <Download className="h-4 w-4 text-[#2f3e68]" />
              Baixar meus dados (JSON)
            </button>
            <button
              type="button"
              disabled={busyLgpd}
              onClick={() => setConfirmDeleteOpen(true)}
              className="btn-danger-outline px-3.5 py-2"
            >
              <Trash2 className="h-4 w-4" />
              Solicitar exclusão dos meus dados
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Solicitar exclusão definitiva dos dados"
        description="Registraremos um pedido oficial de exclusão/anonimização (Art. 18 da LGPD) para a equipe de privacidade remover seus dados pessoais e currículo."
        confirmLabel="Confirmar solicitação"
        loading={busyLgpd}
        onConfirm={handleRequestDeletion}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

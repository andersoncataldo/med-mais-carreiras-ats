"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  FileText,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  UploadCloud,
  UserCheck,
} from "lucide-react";
import type { JobQuestion } from "@/lib/types";
import { brand } from "@/lib/brand";
import { UF_OPTIONS } from "@/lib/constants";

interface ApplyFormProps {
  jobId: string;
  jobTitle: string;
  questions: JobQuestion[];
}

export function ApplyForm({ jobId, jobTitle, questions }: ApplyFormProps) {
  const pathname = usePathname();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("Goiânia");
  const [state, setState] = useState("GO");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [summary, setSummary] = useState("");
  const [isPcd, setIsPcd] = useState(false);
  const [lgpdAccepted, setLgpdAccepted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [savedResumeName, setSavedResumeName] = useState<string | null>(null);
  const [signedInUser, setSignedInUser] = useState<{
    email: string;
    full_name: string;
  } | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [protocol, setProtocol] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Pré-preenche dados e currículo se o candidato já estiver logado
  useEffect(() => {
    fetch("/api/candidate/profile")
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setSignedInUser(data.user);
          if (data.candidate) {
            setFullName(data.candidate.full_name || data.user.full_name || "");
            setEmail(data.candidate.email || data.user.email || "");
            setPhone(data.candidate.phone || "");
            setCity(data.candidate.city || "Goiânia");
            setState(data.candidate.state || "GO");
            setLinkedinUrl(data.candidate.linkedin_url || "");
            setSummary(data.candidate.professional_summary || "");
            setIsPcd(Boolean(data.candidate.is_pcd));
            setSavedResumeName(data.candidate.resume_filename || null);
          } else {
            setFullName(data.user.full_name || "");
            setEmail(data.user.email || "");
          }
        }
      })
      .catch(() => {})
      .finally(() => setAuthChecked(true));
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!lgpdAccepted) {
      setError("Você precisa concordar com o termo de privacidade (LGPD).");
      return;
    }

    for (const q of questions) {
      if (q.is_required && !(answers[q.question_text] || "").trim()) {
        setError(`Responda à pergunta obrigatória: "${q.question_text}"`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append("job_id", jobId);
      formData.append("full_name", fullName);
      formData.append("email", email);
      formData.append("phone", phone);
      formData.append("city", city);
      formData.append("state", state);
      formData.append("linkedin_url", linkedinUrl);
      formData.append("professional_summary", summary);
      formData.append("is_pcd", String(isPcd));
      formData.append("lgpd_accepted", String(lgpdAccepted));
      formData.append("answers", JSON.stringify(answers));
      const urlParams = new URLSearchParams(window.location.search);
      const utmSource =
        urlParams.get("src") || urlParams.get("utm_source") || "portal";
      formData.append("utm_source", utmSource);
      if (resumeFile) {
        formData.append("resume", resumeFile);
      }

      const res = await fetch("/api/public/applications", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível enviar sua candidatura.");
        return;
      }

      setProtocol(data.protocol);
    } catch {
      setError("Erro de conexão ao enviar candidatura. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyProtocol() {
    if (!protocol) return;
    navigator.clipboard.writeText(protocol);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (protocol) {
    return (
      <div className="card-enterprise p-6 sm:p-7">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#ecfdf5] text-[#059669]">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <p className="enterprise-eyebrow mt-4 text-[#059669]">
            Candidatura Confirmada
          </p>
          <h3 className="enterprise-page-title mt-1 text-2xl">
            Recebemos sua inscrição!
          </h3>
          <p className="mt-2 max-w-sm text-xs text-[#64748b]">
            Sua candidatura para <strong>{jobTitle}</strong> foi registrada com
            sucesso. Guarde o código abaixo para acompanhar o andamento:
          </p>

          <div className="mt-5 flex w-full items-center justify-between rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-4 py-3">
            <div className="text-left">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                Protocolo
              </p>
              <p className="font-mono text-lg font-semibold text-[#2f3e68]">
                {protocol}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyProtocol}
              className="btn-secondary min-h-9 px-3 py-1.5 text-xs"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copiado!" : "Copiar"}
            </button>
          </div>

          <div className="mt-6 flex w-full flex-col gap-2">
            <Link
              href={`/acompanhar?protocolo=${encodeURIComponent(protocol)}&email=${encodeURIComponent(email)}`}
              className="btn-primary w-full"
            >
              Acompanhar status da candidatura
            </Link>
            <Link href="/" className="btn-secondary w-full">
              Ver outras vagas abertas
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (brand.requireCandidateLogin && !authChecked) {
    return (
      <div className="card-enterprise flex items-center justify-center gap-2 p-8 text-xs text-[#64748b]">
        <Loader2 className="h-4 w-4 animate-spin text-[#2f3e68]" />
        Verificando sua sessão...
      </div>
    );
  }

  if (brand.requireCandidateLogin && authChecked && !signedInUser) {
    const nextPath = pathname || "/";
    return (
      <div className="card-enterprise p-6 text-center space-y-3">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-[#eef2ff] text-[#2f3e68]">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="text-base font-semibold text-[#0f172a]">
          Entre ou crie sua conta para se candidatar
        </h2>
        <p className="text-xs text-[#64748b]">
          Com sua conta você salva o currículo uma única vez e acompanha todas
          as etapas em um só lugar.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Link
            href={`/candidato/entrar?redirect=${encodeURIComponent(nextPath)}`}
            className="btn-primary w-full"
          >
            Entrar na Área do Candidato
          </Link>
          <Link
            href={`/candidato/entrar?modo=cadastro&redirect=${encodeURIComponent(nextPath)}`}
            className="btn-secondary w-full"
          >
            Criar conta gratuita
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="card-enterprise p-5 sm:p-6">
      <div className="border-b border-[#f1f5f9] pb-4">
        <p className="enterprise-eyebrow">Candidatura</p>
        <h2 className="mt-1 text-lg font-semibold text-[#0f172a]">
          Inscreva-se nesta vaga
        </h2>
        <p className="mt-1 text-xs text-[#64748b]">
          Preencha seus dados essenciais abaixo. Leva menos de 2 minutos.
        </p>
      </div>

      {signedInUser && (
        <div className="mt-4 flex items-center justify-between gap-2 rounded-md border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-2 text-xs text-[#065f46]">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <UserCheck className="h-3.5 w-3.5" />
            Dados preenchidos da sua conta
          </span>
          <Link href="/candidato" className="font-bold underline">
            Meu perfil
          </Link>
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#e11d48]/30 bg-[#fff1f2] p-3 text-xs font-medium text-[#be123c]">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div>
          <label className="form-label" htmlFor="full_name">
            Nome completo <span className="text-[#be123c]">*</span>
          </label>
          <input
            id="full_name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Ex.: Maria Clara Silva"
            className="form-input"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="form-label" htmlFor="email">
              E-mail <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="email"
              type="email"
              required
              readOnly={Boolean(signedInUser)}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="voce@email.com"
              className={`form-input ${signedInUser ? "bg-[#f8fafc] text-[#475569] cursor-not-allowed" : ""}`}
            />
          </div>
          <div>
            <label className="form-label" htmlFor="phone">
              WhatsApp / Telefone <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(62) 99999-9999"
              className="form-input"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="col-span-2">
            <label className="form-label" htmlFor="city">
              Cidade <span className="text-[#be123c]">*</span>
            </label>
            <input
              id="city"
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label" htmlFor="state">
              UF <span className="text-[#be123c]">*</span>
            </label>
            <select
              id="state"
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
          <label className="form-label" htmlFor="linkedin">
            LinkedIn ou Portfólio (opcional)
          </label>
          <input
            id="linkedin"
            type="url"
            value={linkedinUrl}
            onChange={(e) => setLinkedinUrl(e.target.value)}
            placeholder="https://linkedin.com/in/seu-perfil"
            className="form-input"
          />
        </div>

        {/* Upload de Currículo PDF */}
        <div>
          <label className="form-label" htmlFor="resume">
            Currículo em PDF (até 5 MB)
          </label>
          <label
            htmlFor="resume"
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#cbd5e1] bg-[#f8fafc] px-4 py-4 text-center transition-colors hover:border-[#2f3e68] hover:bg-[#eef2ff]/40"
          >
            {resumeFile ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#2f3e68]">
                <FileText className="h-4 w-4" />
                <span className="max-w-[220px] truncate">{resumeFile.name}</span>
                <span className="text-[#64748b]">
                  ({(resumeFile.size / 1024 / 1024).toFixed(2)} MB)
                </span>
              </div>
            ) : savedResumeName ? (
              <div className="flex flex-col items-center gap-1 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#047857]">
                  <FileText className="h-4 w-4" />
                  Usando currículo salvo: {savedResumeName}
                </span>
                <span className="text-[11px] text-[#64748b]">
                  Clique se quiser enviar outro PDF para esta vaga
                </span>
              </div>
            ) : (
              <>
                <UploadCloud className="h-6 w-6 text-[#64748b]" />
                <p className="mt-1 text-xs font-semibold text-[#334155]">
                  Clique para anexar seu currículo (.pdf)
                </p>
                <p className="text-[11px] text-[#64748b]">
                  Armazenamento privado protegido pela LGPD
                </p>
              </>
            )}
            <input
              id="resume"
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] || null;
                if (file && file.size > 5 * 1024 * 1024) {
                  setError("O arquivo PDF deve ter no máximo 5 MB.");
                  return;
                }
                setError(null);
                setResumeFile(file);
              }}
            />
          </label>
        </div>

        {/* Perguntas de triagem da vaga */}
        {questions.length > 0 && (
          <div className="space-y-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#2f3e68]">
              Perguntas de Triagem
            </p>
            {questions.map((q) => (
              <div key={q.id}>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {q.question_text}{" "}
                  {q.is_required && <span className="text-[#be123c]">*</span>}
                </label>

                {q.question_type === "yes_no" ? (
                  <div className="flex gap-2">
                    {["Sim", "Não"].map((opt) => {
                      const active = answers[q.question_text] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({
                              ...prev,
                              [q.question_text]: opt,
                            }))
                          }
                          className={`flex-1 rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "border-[#2f3e68] bg-[#2f3e68] text-white"
                              : "border-[#cbd5e1] bg-white text-[#334155] hover:bg-[#f1f5f9]"
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : q.question_type === "select" && q.options ? (
                  <select
                    required={q.is_required}
                    value={answers[q.question_text] || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.question_text]: e.target.value,
                      }))
                    }
                    className="form-input text-sm"
                  >
                    <option value="">Selecione...</option>
                    {q.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required={q.is_required}
                    value={answers[q.question_text] || ""}
                    onChange={(e) =>
                      setAnswers((prev) => ({
                        ...prev,
                        [q.question_text]: e.target.value,
                      }))
                    }
                    placeholder="Sua resposta..."
                    className="form-input text-sm"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="form-label" htmlFor="summary">
            Breve resumo profissional (opcional)
          </label>
          <textarea
            id="summary"
            rows={3}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Conte resumidamente sua experiência relevante para esta vaga..."
            className="form-input min-h-[84px] py-2 text-sm"
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#334155]">
          <input
            type="checkbox"
            checked={isPcd}
            onChange={(e) => setIsPcd(e.target.checked)}
            className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
          />
          Sou Pessoa com Deficiência (PcD)
        </label>

        {/* Aceite LGPD */}
        <div className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#475569]">
            <input
              type="checkbox"
              required
              checked={lgpdAccepted}
              onChange={(e) => setLgpdAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
            />
            <span>
              Concordo com o tratamento dos meus dados pela{" "}
              <strong>{brand.legalName}</strong> exclusivamente para fins de
              recrutamento e banco de talentos por até 12 meses, conforme a{" "}
              <Link
                href="/lgpd"
                target="_blank"
                className="font-semibold text-[#2f3e68] underline"
              >
                Política de Privacidade (LGPD)
              </Link>
              .
            </span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Enviando candidatura...
            </>
          ) : (
            <>
              Enviar candidatura
              <Send className="h-4 w-4" />
            </>
          )}
        </button>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#64748b]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
          Seus dados são protegidos e nunca compartilhados com terceiros.
        </p>
      </form>
    </div>
  );
}

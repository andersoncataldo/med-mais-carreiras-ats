"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { BrandHeader } from "@/components/brand-header";
import { BrandFooter } from "@/components/brand-footer";
import { brand } from "@/lib/brand";

export default function LgpdPage() {
  const [email, setEmail] = useState("");
  const [requestType, setRequestType] = useState<"export" | "deletion">(
    "deletion"
  );
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/public/lgpd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidate_email: email,
          request_type: requestType,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível registrar a solicitação.");
        return;
      }
      setSuccess(data.message);
      setEmail("");
      setNotes("");
    } catch {
      setError("Erro de conexão ao registrar solicitação.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <BrandHeader />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8">
          <p className="enterprise-eyebrow">Transparência &amp; Proteção de Dados</p>
          <h1 className="enterprise-page-title mt-2 text-3xl">
            Política de Privacidade e LGPD
          </h1>
          <p className="mt-2 text-sm text-[#64748b]">
            {brand.legalName} &bull; CNPJ {brand.cnpj}
          </p>
        </div>

        <div className="card-enterprise space-y-5 p-6 text-sm leading-relaxed text-[#334155]">
          <div className="flex items-start gap-3 rounded-xl bg-[#ecfdf5] p-4 text-xs text-[#047857]">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Tratamos seus dados pessoais estritamente para processos seletivos
              e banco de talentos, em conformidade com a Lei Geral de Proteção
              de Dados (Lei nº 13.709/2018).
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
              1. Quais dados coletamos e por quê
            </h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              Coletamos nome, e-mail, telefone/WhatsApp, cidade/UF, currículo em
              PDF, respostas de triagem e, quando informado voluntariamente,
              informação de Pessoa com Deficiência (PcD) para promover inclusão
              e adequação de vagas.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
              2. Segurança e prazo de retenção
            </h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              Currículos ficam armazenados em repositório privado com controle
              de acesso restrito à equipe de Recrutamento e Seleção. Os dados
              são mantidos por até 12 meses para futuras oportunidades, podendo
              ser removidos antes mediante solicitação do titular.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
              3. Contato do Encarregado (DPO)
            </h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              Você pode exercer seus direitos pelo formulário abaixo ou pelo
              e-mail{" "}
              <span className="font-mono font-semibold text-[#2f3e68]">
                {brand.privacyEmail}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="card-enterprise mt-6 p-6">
          <h2 className="text-base font-semibold text-[#0f172a]">
            Solicitar exclusão ou exportação dos meus dados
          </h2>
          <p className="mt-1 text-xs text-[#64748b]">
            Registre seu pedido abaixo usando o mesmo e-mail utilizado nas suas
            candidaturas.
          </p>

          {error && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#e11d48]/30 bg-[#fff1f2] p-3 text-xs font-medium text-[#be123c]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mt-4 flex items-start gap-2 rounded-lg border border-[#059669]/30 bg-[#ecfdf5] p-3 text-xs font-medium text-[#047857]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="form-label" htmlFor="lgpd_email">
                  Seu e-mail <span className="text-[#be123c]">*</span>
                </label>
                <input
                  id="lgpd_email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="voce@email.com"
                  className="form-input"
                />
              </div>

              <div>
                <label className="form-label" htmlFor="lgpd_type">
                  Tipo de solicitação
                </label>
                <select
                  id="lgpd_type"
                  value={requestType}
                  onChange={(e) =>
                    setRequestType(e.target.value as "export" | "deletion")
                  }
                  className="form-input"
                >
                  <option value="deletion">
                    Exclusão definitiva dos meus dados
                  </option>
                  <option value="export">
                    Relatório / Exportação dos meus dados
                  </option>
                </select>
              </div>
            </div>

            <div>
              <label className="form-label" htmlFor="lgpd_notes">
                Observações (opcional)
              </label>
              <textarea
                id="lgpd_notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Detalhes adicionais sobre seu pedido..."
                className="form-input min-h-[72px] py-2 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Registrando...
                </>
              ) : (
                "Registrar solicitação LGPD"
              )}
            </button>
          </form>
        </div>
      </main>

      <BrandFooter />
    </div>
  );
}

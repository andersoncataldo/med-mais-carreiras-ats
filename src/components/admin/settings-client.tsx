"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Save,
  Settings,
  ShieldCheck,
} from "lucide-react";
import type {
  CompanySettings,
  StaffProfile,
  WhatsAppTemplate,
} from "@/lib/types";

interface SettingsClientProps {
  staff: StaffProfile;
  initialSettings: CompanySettings;
}

export function SettingsClient({
  staff,
  initialSettings,
}: SettingsClientProps) {
  const router = useRouter();
  const isAdmin = staff.role === "admin";

  const [form, setForm] = useState<CompanySettings>(initialSettings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function updateTemplate(idx: number, patch: Partial<WhatsAppTemplate>) {
    setForm((prev) => ({
      ...prev,
      whatsapp_templates: prev.whatsapp_templates.map((t, i) =>
        i === idx ? { ...t, ...patch } : t
      ),
    }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Erro ao salvar ajustes.",
        });
        return;
      }
      setFeedback({
        type: "success",
        text: "Configurações white-label e templates salvos com sucesso!",
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Cartão da Sessão Atual */}
      <div className="card-enterprise flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#0f172a] text-sm font-bold text-white">
            {staff.full_name.slice(0, 2).toUpperCase()}
          </div>
          <div>
            <p className="text-sm font-bold text-[#0f172a]">{staff.full_name}</p>
            <p className="text-xs text-[#64748b]">{staff.email}</p>
          </div>
        </div>
        <span className="status-badge badge-info">
          <ShieldCheck className="h-3.5 w-3.5" />
          {staff.role === "admin" ? "Administrador" : "Recrutador"}
        </span>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs font-semibold ${
            feedback.type === "success"
              ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#047857]"
              : "border-[#fecdd3] bg-[#fff1f2] text-[#be123c]"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="h-4 w-4" />
          ) : (
            <AlertCircle className="h-4 w-4" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f1f5f9] text-[#2f3e68]">
                <Settings className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Identidade White-Label do Portal
                </h2>
                <p className="text-xs text-[#64748b]">
                  Personalize textos do portal público, dados jurídicos e
                  benefícios padrão.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <div>
              <label className="form-label">Nome Fantasia</label>
              <input
                disabled={!isAdmin}
                value={form.company_name}
                onChange={(e) =>
                  setForm({ ...form, company_name: e.target.value })
                }
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">Razão Social</label>
              <input
                disabled={!isAdmin}
                value={form.legal_name}
                onChange={(e) =>
                  setForm({ ...form, legal_name: e.target.value })
                }
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">Eyebrow / Marca Superior</label>
              <input
                disabled={!isAdmin}
                value={form.eyebrow}
                onChange={(e) => setForm({ ...form, eyebrow: e.target.value })}
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">CNPJ</label>
              <input
                disabled={!isAdmin}
                value={form.cnpj}
                onChange={(e) => setForm({ ...form, cnpj: e.target.value })}
                className="form-input font-mono"
              />
            </div>
            <div>
              <label className="form-label">Cidade Sede</label>
              <input
                disabled={!isAdmin}
                value={form.primary_city}
                onChange={(e) =>
                  setForm({ ...form, primary_city: e.target.value })
                }
                className="form-input"
              />
            </div>
            <div>
              <label className="form-label">E-mail Encarregado LGPD (DPO)</label>
              <input
                type="email"
                disabled={!isAdmin}
                value={form.privacy_email}
                onChange={(e) =>
                  setForm({ ...form, privacy_email: e.target.value })
                }
                className="form-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="form-label">Título Principal da Home</label>
              <input
                disabled={!isAdmin}
                value={form.hero_title}
                onChange={(e) =>
                  setForm({ ...form, hero_title: e.target.value })
                }
                className="form-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="form-label">Subtítulo da Home</label>
              <textarea
                rows={2}
                disabled={!isAdmin}
                value={form.hero_subtitle}
                onChange={(e) =>
                  setForm({ ...form, hero_subtitle: e.target.value })
                }
                className="form-input min-h-[72px] py-2"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="form-label">
                Benefícios Padrão (sugeridos ao criar vagas)
              </label>
              <textarea
                rows={4}
                disabled={!isAdmin}
                value={form.default_benefits}
                onChange={(e) =>
                  setForm({ ...form, default_benefits: e.target.value })
                }
                className="form-input min-h-[96px] py-2"
              />
            </div>
          </div>
        </div>

        {/* Templates de WhatsApp / E-mail por Etapa */}
        <div className="tms-card">
          <div className="tms-card-header">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#ecfdf5] text-[#047857]">
                <MessageCircle className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                  Templates de Mensagens (WhatsApp &amp; E-mail)
                </h2>
                <p className="text-xs text-[#64748b]">
                  Variáveis disponíveis:{" "}
                  <code className="font-mono text-[#2f3e68]">
                    {"{{nome}} {{vaga}} {{protocolo}} {{empresa}}"}
                  </code>
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4 p-5">
            {form.whatsapp_templates.map((tpl, idx) => (
              <div
                key={tpl.id}
                className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <input
                    disabled={!isAdmin}
                    value={tpl.label}
                    onChange={(e) =>
                      updateTemplate(idx, { label: e.target.value })
                    }
                    className="form-input min-h-9 max-w-xs text-xs font-semibold"
                  />
                  <span className="status-badge badge-neutral">
                    Etapa: {tpl.stage}
                  </span>
                </div>
                <textarea
                  rows={2}
                  disabled={!isAdmin}
                  value={tpl.body}
                  onChange={(e) =>
                    updateTemplate(idx, { body: e.target.value })
                  }
                  className="form-input min-h-[70px] py-2 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Salvando...
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  Salvar Configurações
                </>
              )}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  PIPELINE_STAGES,
  STAGE_MAP,
  type ApplicationStage,
  type Candidate,
} from "@/lib/types";
import { brand } from "@/lib/brand";
import { buildWhatsAppUrl, formatDateBR, formatPhoneBR } from "@/lib/utils";
import { Toast, type ToastMessage } from "@/components/ui/toast";

export interface TalentRow extends Candidate {
  applications: {
    id: string;
    protocol: string;
    stage: ApplicationStage;
    job_id: string;
    job: { title: string } | null;
  }[];
}

export function TalentBankClient({ talents }: { talents: TalentRow[] }) {
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [onlyPcd, setOnlyPcd] = useState(false);
  const [loadingResumeId, setLoadingResumeId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const availableStates = useMemo(() => {
    const set = new Set<string>();
    for (const t of talents) {
      if (t.state && t.state !== "NA") set.add(t.state.toUpperCase());
    }
    return Array.from(set).sort();
  }, [talents]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return talents.filter((t) => {
      if (onlyPcd && !t.is_pcd) return false;
      if (stateFilter !== "all" && t.state.toUpperCase() !== stateFilter) {
        return false;
      }
      if (
        stageFilter !== "all" &&
        !t.applications.some((a) => a.stage === stageFilter)
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        t.full_name,
        t.email,
        t.city,
        t.state,
        t.professional_summary || "",
        ...t.applications.map((a) => a.job?.title || ""),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [talents, search, stateFilter, stageFilter, onlyPcd]);

  const hasFilters =
    search.trim() !== "" ||
    stateFilter !== "all" ||
    stageFilter !== "all" ||
    onlyPcd;

  async function openResume(candidateId: string, path: string) {
    setLoadingResumeId(candidateId);
    try {
      const res = await fetch(
        `/api/admin/resumes?path=${encodeURIComponent(path)}`
      );
      const data = await res.json();
      if (res.ok && data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      } else {
        setToast({
          type: "error",
          text: data.error || "Não foi possível abrir o currículo PDF.",
        });
        setTimeout(() => setToast(null), 4000);
      }
    } finally {
      setLoadingResumeId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card-enterprise flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, e-mail, cidade, resumo ou vaga aplicada..."
            className="form-input min-h-9 pl-9 text-xs"
          />
        </div>

        <select
          aria-label="Filtrar por etapa"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="form-input min-h-9 lg:w-44 text-xs"
        >
          <option value="all">Etapa: Todas</option>
          {PIPELINE_STAGES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Filtrar por UF"
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="form-input min-h-9 lg:w-32 text-xs"
        >
          <option value="all">UF: Todas</option>
          {availableStates.map((uf) => (
            <option key={uf} value={uf}>
              {uf}
            </option>
          ))}
        </select>

        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 text-xs font-semibold text-[#475569]">
          <input
            type="checkbox"
            checked={onlyPcd}
            onChange={(e) => setOnlyPcd(e.target.checked)}
            className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
          />
          Somente PcD
        </label>

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStateFilter("all");
              setStageFilter("all");
              setOnlyPcd(false);
            }}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2f3e68] hover:underline cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Limpar
          </button>
        )}
      </div>

      <p className="text-xs text-[#64748b]">
        Exibindo <strong className="text-[#0f172a]">{filtered.length}</strong> de{" "}
        <strong className="text-[#0f172a]">{talents.length}</strong> talentos
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((talent) => (
          <div
            key={talent.id}
            className="card-enterprise flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0f172a]">
                    {talent.full_name}
                  </h3>
                  <p className="text-xs text-[#64748b]">{talent.email}</p>
                </div>
                {talent.is_pcd && (
                  <span className="rounded bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                    PcD
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#64748b]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#94a3b8]" />
                  {talent.city} - {talent.state}
                </span>
                <span>{formatPhoneBR(talent.phone)}</span>
              </div>

              {talent.professional_summary && (
                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#475569]">
                  {talent.professional_summary}
                </p>
              )}

              {talent.applications.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {talent.applications.map((app) => {
                    const stage = STAGE_MAP[app.stage];
                    return (
                      <Link
                        key={app.id}
                        href={`/admin/kanban?vaga=${app.job_id}`}
                        title="Abrir no Kanban"
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold hover:opacity-85 transition-opacity"
                        style={{
                          backgroundColor: stage?.badgeBg,
                          color: stage?.badgeFg,
                        }}
                      >
                        {app.job?.title || "Vaga"} &bull; {stage?.shortLabel}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-3">
              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748b]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                LGPD até {formatDateBR(talent.lgpd_retention_until)}
              </span>

              <div className="flex items-center gap-2">
                {talent.resume_path && (
                  <button
                    type="button"
                    disabled={loadingResumeId === talent.id}
                    onClick={() => openResume(talent.id, talent.resume_path!)}
                    className="btn-secondary min-h-8 px-2.5 py-1 text-xs"
                  >
                    {loadingResumeId === talent.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 text-[#2f3e68]" />
                    )}
                    PDF
                  </button>
                )}
                <a
                  href={buildWhatsAppUrl(
                    talent.phone,
                    `Olá ${talent.full_name.split(" ")[0]}, aqui é do RH da ${brand.companyName}! Temos uma oportunidade que combina com o seu perfil em nosso banco de talentos.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-md bg-[#059669] px-3 py-1 text-xs font-semibold text-white hover:bg-[#047857]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="card-enterprise col-span-full py-12 text-center text-xs text-[#64748b]">
            Nenhum talento encontrado com esse filtro.
          </div>
        )}
      </div>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

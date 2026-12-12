"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
  Sparkles,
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

interface RagSearchHit {
  candidateId: string;
  affinityPct: number;
  matchedTerms: string[];
  detectedSkills: string[];
  evidenceSnippet: string;
  hasVectorMatch: boolean;
  hasFtsMatch: boolean;
}

const RAG_SUGGESTIONS = [
  "logística estoque WMS expedição",
  "vendedor externo RCA farmácia",
  "desenvolvedor fullstack ERP postgres",
  "televendas negociação comercial",
];

export function TalentBankClient({ talents }: { talents: TalentRow[] }) {
  const [search, setSearch] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [stageFilter, setStageFilter] = useState("all");
  const [onlyPcd, setOnlyPcd] = useState(false);
  const [loadingResumeId, setLoadingResumeId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  // Busca Semântica RAG (Postgres FTS PT-BR + pgvector + Taxonomia Saúde)
  const [ragQuery, setRagQuery] = useState("");
  const [ragLoading, setRagLoading] = useState(false);
  const [ragMode, setRagMode] = useState<string | null>(null);
  const [ragResults, setRagResults] = useState<Map<string, RagSearchHit> | null>(
    null
  );

  const availableStates = useMemo(() => {
    const set = new Set<string>();
    for (const t of talents) {
      if (t.state && t.state !== "NA") set.add(t.state.toUpperCase());
    }
    return Array.from(set).sort();
  }, [talents]);

  async function runRagSearch(customQuery?: string, e?: FormEvent) {
    if (e) e.preventDefault();
    const q = (customQuery ?? ragQuery).trim();
    if (q.length < 2) {
      setRagResults(null);
      setRagMode(null);
      return;
    }
    if (customQuery !== undefined) setRagQuery(customQuery);
    setRagLoading(true);
    try {
      const res = await fetch("/api/admin/rag/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          stage: stageFilter,
          state: stateFilter,
          onlyPcd,
          limit: 25,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          text: data.error || "Erro na busca semântica RAG.",
        });
        setTimeout(() => setToast(null), 4000);
        return;
      }
      const map = new Map<string, RagSearchHit>();
      for (const item of (data.results || []) as RagSearchHit[]) {
        map.set(item.candidateId, item);
      }
      setRagResults(map);
      setRagMode(data.mode || "hybrid_fts_local");
    } catch {
      setToast({
        type: "error",
        text: "Erro de conexão com o motor de busca semântica.",
      });
      setTimeout(() => setToast(null), 4000);
    } finally {
      setRagLoading(false);
    }
  }

  function clearRagSearch() {
    setRagQuery("");
    setRagResults(null);
    setRagMode(null);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = talents.filter((t) => {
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
      if (ragResults !== null) {
        return ragResults.has(t.id);
      }
      if (!q) return true;
      const haystack = [
        t.full_name,
        t.email,
        t.city,
        t.state,
        t.professional_summary || "",
        ...(t.extracted_skills || []),
        ...t.applications.map((a) => a.job?.title || ""),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    if (ragResults !== null) {
      return [...base].sort(
        (a, b) =>
          (ragResults.get(b.id)?.affinityPct || 0) -
          (ragResults.get(a.id)?.affinityPct || 0)
      );
    }
    return base;
  }, [talents, search, stateFilter, stageFilter, onlyPcd, ragResults]);

  const hasFilters =
    search.trim() !== "" ||
    stateFilter !== "all" ||
    stageFilter !== "all" ||
    onlyPcd ||
    ragResults !== null;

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
      {/* Busca Semântica Híbrida (RAG: FTS PT-BR + pgvector + Taxonomia Saúde) */}
      <form
        onSubmit={(e) => runRagSearch(undefined, e)}
        className="card-enterprise border-[#cbd5e1] bg-[#f8fafc] p-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#2f3e68]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
              Busca Semântica RAG no Banco de Talentos
            </span>
          </div>
          {ragMode && (
            <span className="rounded bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#475569] border border-[#e2e8f0]">
              Motor:{" "}
              {ragMode === "hybrid_pgvector_fts"
                ? "pgvector + FTS PT-BR (RRF)"
                : "Hybrid RAG PT-BR (FTS + Taxonomia)"}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={ragQuery}
            onChange={(e) => setRagQuery(e.target.value)}
            placeholder='Busque em linguagem natural (ex.: "experiência em armazém, WMS e controle de validade")...'
            className="form-input min-h-9 flex-1 bg-white text-xs"
          />
          <button
            type="submit"
            disabled={ragLoading || ragQuery.trim().length < 2}
            className="btn-primary min-h-9 px-4 text-xs"
          >
            {ragLoading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Ranqueamento RAG
          </button>
          {ragResults !== null && (
            <button
              type="button"
              onClick={clearRagSearch}
              className="btn-secondary min-h-9 px-3 text-xs"
            >
              Limpar RAG
            </button>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-[#64748b]">Sugestões:</span>
          {RAG_SUGGESTIONS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => runRagSearch(s)}
              className="rounded border border-[#e2e8f0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475569] hover:border-[#2f3e68] hover:text-[#2f3e68] cursor-pointer transition-colors"
            >
              {s}
            </button>
          ))}
        </div>
      </form>

      {/* Filtros Tradicionais CRM */}
      <div className="card-enterprise flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtro rápido por nome, e-mail, cidade ou vaga aplicada..."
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
              clearRagSearch();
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
        {ragResults !== null && (
          <span className="ml-1.5 text-[#2f3e68] font-semibold">
            &bull; Ordenado por afinidade semântica para &ldquo;{ragQuery}&rdquo;
          </span>
        )}
      </p>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((talent) => {
          const ragHit = ragResults?.get(talent.id) || null;
          return (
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
                  <div className="flex items-center gap-1.5">
                    {ragHit && (
                      <span className="rounded bg-[#eef2ff] px-2 py-0.5 font-mono text-[11px] font-bold text-[#2f3e68]">
                        {ragHit.affinityPct}% afinidade
                      </span>
                    )}
                    {talent.is_pcd && (
                      <span className="rounded bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-bold text-[#047857]">
                        PcD
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#64748b]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#94a3b8]" />
                    {talent.city} - {talent.state}
                  </span>
                  <span>{formatPhoneBR(talent.phone)}</span>
                </div>

                {ragHit && (
                  <div className="mt-3 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-2.5 text-[11px] text-[#334155]">
                    <p className="font-semibold text-[#2f3e68]">
                      Evidência recuperada:
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-[#475569]">
                      {ragHit.evidenceSnippet}
                    </p>
                    {ragHit.detectedSkills.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {ragHit.detectedSkills.map((sk) => (
                          <span
                            key={sk}
                            className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#334155] border border-[#e2e8f0]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {!ragHit && talent.professional_summary && (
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
          );
        })}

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

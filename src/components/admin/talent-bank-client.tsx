"use client";

import { useMemo, useState } from "react";
import {
  FileText,
  Loader2,
  MapPin,
  MessageCircle,
  Search,
  ShieldCheck,
} from "lucide-react";
import { STAGE_MAP, type ApplicationStage, type Candidate } from "@/lib/types";
import { brand } from "@/lib/brand";
import { buildWhatsAppUrl, formatDateBR, formatPhoneBR } from "@/lib/utils";

export interface TalentRow extends Candidate {
  applications: {
    id: string;
    protocol: string;
    stage: ApplicationStage;
    job: { title: string } | null;
  }[];
}

export function TalentBankClient({ talents }: { talents: TalentRow[] }) {
  const [search, setSearch] = useState("");
  const [onlyPcd, setOnlyPcd] = useState(false);
  const [loadingResumeId, setLoadingResumeId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return talents.filter((t) => {
      if (onlyPcd && !t.is_pcd) return false;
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
  }, [talents, search, onlyPcd]);

  async function openResume(candidateId: string, path: string) {
    setLoadingResumeId(candidateId);
    try {
      const res = await fetch(
        `/api/admin/resumes?path=${encodeURIComponent(path)}`
      );
      const data = await res.json();
      if (res.ok && data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setLoadingResumeId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card-enterprise flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pesquisar por nome, e-mail, cidade, resumo ou vaga aplicada..."
            className="form-input pl-9 text-sm"
          />
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#475569]">
          <input
            type="checkbox"
            checked={onlyPcd}
            onChange={(e) => setOnlyPcd(e.target.checked)}
            className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
          />
          Somente PcD
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {filtered.map((talent) => (
          <div
            key={talent.id}
            className="card-enterprise flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0f172a]">
                    {talent.full_name}
                  </h3>
                  <p className="text-xs text-[#64748b]">{talent.email}</p>
                </div>
                {talent.is_pcd && (
                  <span className="rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[10px] font-bold text-[#047857]">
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
                      <span
                        key={app.id}
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: stage?.badgeBg,
                          color: stage?.badgeFg,
                        }}
                      >
                        {app.job?.title || "Vaga"} &bull; {stage?.shortLabel}
                      </span>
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
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[#059669] px-3 py-1 text-xs font-semibold text-white hover:bg-[#047857]"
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
    </div>
  );
}

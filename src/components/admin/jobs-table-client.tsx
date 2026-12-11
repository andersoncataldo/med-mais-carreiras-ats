"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BriefcaseBusiness,
  Check,
  Copy,
  CopyPlus,
  Download,
  ExternalLink,
  Kanban,
  Loader2,
  Pencil,
  QrCode,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  EMPLOYMENT_TYPE_LABELS,
  JOB_STATUS_LABELS,
  WORK_MODEL_LABELS,
  type Job,
  type JobStatus,
  type StaffRole,
} from "@/lib/types";
import { brand } from "@/lib/brand";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Toast, type ToastMessage } from "@/components/ui/toast";

interface JobsTableClientProps {
  initialJobs: Job[];
  staffRole: StaffRole;
}

const UTM_CHANNELS = [
  { id: "cartaz", label: "Cartaz / QR Interno" },
  { id: "whatsapp", label: "Grupos de WhatsApp" },
  { id: "linkedin", label: "LinkedIn" },
  { id: "indicacao", label: "Indicação Colaborador" },
];

export function JobsTableClient({
  initialJobs,
  staffRole,
}: JobsTableClientProps) {
  const router = useRouter();
  const [jobs, setJobs] = useState(initialJobs);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Job | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  function showToast(type: ToastMessage["type"], text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  // Modal QR Code + UTM
  const [qrJob, setQrJob] = useState<Job | null>(null);
  const [qrChannel, setQrChannel] = useState("cartaz");
  const [qrData, setQrData] = useState<{ url: string; svg: string } | null>(
    null
  );
  const [qrLoading, setQrLoading] = useState(false);

  const filtered = jobs.filter((job) => {
    if (statusFilter !== "all" && job.status !== statusFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return [job.title, job.department?.name || "", job.location_city]
      .join(" ")
      .toLowerCase()
      .includes(q);
  });

  async function handleStatusChange(jobId: string, newStatus: JobStatus) {
    setBusyId(jobId);
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setJobs((prev) =>
          prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicate(jobId: string) {
    setBusyId(jobId);
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.job) {
        setJobs((prev) => [data.job, ...prev]);
        showToast("success", `Vaga duplicada como rascunho: ${data.job.title}`);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function confirmDeleteJob() {
    if (!deleteTarget) return;
    const jobId = deleteTarget.id;
    const title = deleteTarget.title;
    setBusyId(jobId);
    try {
      const res = await fetch(`/api/admin/jobs/${jobId}`, { method: "DELETE" });
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => j.id !== jobId));
        showToast("success", `Vaga "${title}" excluída.`);
        router.refresh();
      } else {
        showToast("error", "Não foi possível excluir a vaga.");
      }
    } finally {
      setBusyId(null);
      setDeleteTarget(null);
    }
  }

  async function openQrModal(job: Job, channel = "cartaz") {
    setQrJob(job);
    setQrChannel(channel);
    setQrLoading(true);
    try {
      const res = await fetch(
        `/api/admin/jobs/${job.id}/qrcode?src=${encodeURIComponent(channel)}`
      );
      const data = await res.json();
      if (res.ok) {
        setQrData({ url: data.url, svg: data.svg });
      }
    } finally {
      setQrLoading(false);
    }
  }

  function downloadQrSvg() {
    if (!qrData || !qrJob) return;
    const blob = new Blob([qrData.svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `qrcode-${qrJob.slug}-${qrChannel}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleCopyText(text: string, id: string) {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="space-y-4">
      <div className="tms-card">
        <div className="tms-card-header">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#f1f5f9] text-[#2f3e68]">
              <BriefcaseBusiness className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wide text-[#0f172a]">
                Catálogo de Vagas ({filtered.length})
              </h2>
              <p className="text-xs text-[#64748b]">
                Duplique processos, controle publicação e gere QR Codes
                rastreáveis por canal.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar vaga ou área..."
                className="form-input min-h-9 w-56 pl-8 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="form-input min-h-9 w-40 text-xs"
            >
              <option value="all">Todos os status</option>
              <option value="published">Publicadas</option>
              <option value="draft">Rascunhos</option>
              <option value="paused">Pausadas</option>
              <option value="closed">Encerradas</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="text-xs font-bold uppercase tracking-[0.04em]">
              <tr>
                <th className="th-pastel-blue px-3.5 py-2.5">Vaga / Área</th>
                <th className="th-pastel-purple px-3.5 py-2.5">
                  Modelo &amp; Contrato
                </th>
                <th className="th-pastel-amber px-3.5 py-2.5">Candidatos</th>
                <th className="th-pastel-green px-3.5 py-2.5">Status</th>
                <th className="th-pastel-neutral px-3.5 py-2.5 text-right">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f5f9]">
              {filtered.map((job) => {
                const st = JOB_STATUS_LABELS[job.status];
                return (
                  <tr key={job.id} className="hover:bg-[#f8fafc]">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold text-[#0f172a]">
                        {job.title}
                      </p>
                      <p className="text-xs text-[#64748b]">
                        {job.department?.name || "Geral"} &bull;{" "}
                        {job.location_city}/{job.location_state}
                      </p>
                    </td>
                    <td className="px-3.5 py-3 text-xs text-[#475569]">
                      <span className="font-semibold">
                        {EMPLOYMENT_TYPE_LABELS[job.employment_type]}
                      </span>{" "}
                      &bull; {WORK_MODEL_LABELS[job.work_model]}
                    </td>
                    <td className="px-3.5 py-3">
                      <Link
                        href={`/admin/kanban?vaga=${job.id}`}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ff] px-2.5 py-1 font-mono text-xs font-bold text-[#2f3e68] hover:bg-[#2f3e68] hover:text-white transition-colors"
                      >
                        <Kanban className="h-3.5 w-3.5" />
                        {job.applications_count ?? 0}
                      </Link>
                    </td>
                    <td className="px-3.5 py-3">
                      <select
                        disabled={busyId === job.id}
                        value={job.status}
                        onChange={(e) =>
                          handleStatusChange(
                            job.id,
                            e.target.value as JobStatus
                          )
                        }
                        style={{ backgroundColor: st.bg, color: st.fg }}
                        className="rounded-full border border-transparent px-3 py-1 text-[11px] font-bold uppercase cursor-pointer focus:border-[#2f3e68] focus:outline-none"
                      >
                        <option value="published">Publicada</option>
                        <option value="draft">Rascunho</option>
                        <option value="paused">Pausada</option>
                        <option value="closed">Encerrada</option>
                      </select>
                    </td>
                    <td className="px-3.5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {job.status === "published" && (
                          <>
                            <button
                              type="button"
                              onClick={() => openQrModal(job, "cartaz")}
                              title="Divulgar com QR Code & UTM"
                              className="rounded-md border border-[#e2e8f0] p-1.5 text-[#0284c7] hover:bg-[#f0f9ff] cursor-pointer"
                            >
                              <QrCode className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyText(
                                  `${window.location.origin || brand.appUrl}/vagas/${job.slug}`,
                                  job.id
                                )
                              }
                              title="Copiar link público"
                              className="rounded-md border border-[#e2e8f0] p-1.5 text-[#475569] hover:bg-[#f1f5f9] cursor-pointer"
                            >
                              {copiedId === job.id ? (
                                <Check className="h-4 w-4 text-[#059669]" />
                              ) : (
                                <Copy className="h-4 w-4" />
                              )}
                            </button>
                            <Link
                              href={`/vagas/${job.slug}`}
                              target="_blank"
                              title="Abrir página pública"
                              className="rounded-md border border-[#e2e8f0] p-1.5 text-[#475569] hover:bg-[#f1f5f9]"
                            >
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={busyId === job.id}
                          onClick={() => handleDuplicate(job.id)}
                          title="Duplicar vaga"
                          className="rounded-md border border-[#e2e8f0] p-1.5 text-[#475569] hover:bg-[#f1f5f9] cursor-pointer"
                        >
                          <CopyPlus className="h-4 w-4" />
                        </button>
                        <Link
                          href={`/admin/vagas/${job.id}/editar`}
                          title="Editar vaga"
                          className="rounded-md border border-[#e2e8f0] p-1.5 text-[#2f3e68] hover:bg-[#eef2ff]"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        {staffRole === "admin" && (
                          <button
                            type="button"
                            disabled={busyId === job.id}
                            onClick={() => setDeleteTarget(job)}
                            title="Excluir vaga (Admin)"
                            className="rounded-md border border-[#e2e8f0] p-1.5 text-[#be123c] hover:bg-[#fff1f2] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center text-xs text-[#64748b]"
                  >
                    Nenhuma vaga encontrada.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal QR Code + Links UTM Rastreáveis */}
      {qrJob && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1427]/50 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md rounded-lg border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="enterprise-page-badge">
                  <QrCode className="h-3.5 w-3.5" />
                  DIVULGAÇÃO RASTREÁVEL
                </p>
                <h3 className="mt-1 text-base font-bold text-[#0f172a]">
                  {qrJob.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrJob(null)}
                className="rounded-lg p-1 text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4">
              <label className="form-label">Canal de divulgação (UTM)</label>
              <div className="grid grid-cols-2 gap-2">
                {UTM_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => openQrModal(qrJob, ch.id)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer transition-colors ${
                      qrChannel === ch.id
                        ? "border-[#2f3e68] bg-[#eef2ff] text-[#2f3e68]"
                        : "border-[#e2e8f0] bg-white text-[#475569] hover:bg-[#f8fafc]"
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex flex-col items-center rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-5">
              {qrLoading || !qrData ? (
                <div className="flex h-52 items-center justify-center">
                  <Loader2 className="h-6 w-6 animate-spin text-[#2f3e68]" />
                </div>
              ) : (
                <>
                  <div
                    className="rounded-lg border border-[#e2e8f0] bg-white p-2 shadow-xs"
                    dangerouslySetInnerHTML={{ __html: qrData.svg }}
                  />
                  <p className="mt-3 break-all text-center font-mono text-[11px] text-[#475569]">
                    {qrData.url}
                  </p>
                  <div className="mt-4 flex w-full gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText(qrData.url, "qr-url")}
                      className="btn-secondary flex-1 text-xs"
                    >
                      {copiedId === "qr-url" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#059669]" />
                          Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copiar Link
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={downloadQrSvg}
                      className="btn-primary flex-1 text-xs"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Baixar QR (.svg)
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir vaga permanentemente"
        description={`A vaga "${deleteTarget?.title || ""}" e todas as candidaturas vinculadas serão removidas. Se quiser apenas encerrar o recebimento, altere o status para Encerrada.`}
        confirmLabel="Excluir vaga"
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={confirmDeleteJob}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

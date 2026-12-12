"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  Award,
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Columns3,
  Copy,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  GripVertical,
  HeartHandshake,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  User,
  X,
} from "lucide-react";
import {
  EMPLOYMENT_TYPE_LABELS,
  PIPELINE_STAGES,
  RECOMMENDATION_LABELS,
  REJECTION_REASONS,
  STAGE_MAP,
  type Application,
  type ApplicationStage,
  type EmploymentType,
  type InterviewFormat,
  type ScorecardRecommendation,
  type WhatsAppTemplate,
} from "@/lib/types";
import { brand } from "@/lib/brand";
import {
  buildWhatsAppUrl,
  computeStageAging,
  formatCurrencyBRL,
  formatDateBR,
  formatDateTimeBR,
  formatPhoneBR,
  isSafeHttpUrl,
} from "@/lib/utils";
import { Toast, type ToastMessage } from "@/components/ui/toast";

interface JobOption {
  id: string;
  title: string;
  departmentName: string;
}

interface KanbanBoardProps {
  initialApplications: Application[];
  jobs: JobOption[];
  initialJobId: string;
  whatsappTemplates: WhatsAppTemplate[];
  defaultBenefits: string;
}

type DrawerTab =
  | "resumo"
  | "rag"
  | "curriculo"
  | "scorecard"
  | "entrevistas"
  | "decisao";

function interpolateTemplate(template: string, app: Application): string {
  const firstName =
    app.candidate?.full_name?.split(" ")[0] || "Candidato(a)";
  return template
    .replaceAll("{{nome}}", firstName)
    .replaceAll("{{vaga}}", app.job?.title || "nossa oportunidade")
    .replaceAll("{{protocolo}}", app.protocol)
    .replaceAll("{{empresa}}", brand.companyName);
}

function getScorecardAvg(app: Application): string | null {
  const list = app.scorecards || [];
  if (list.length === 0) return null;
  const total = list.reduce(
    (sum, s) =>
      sum +
      (s.technical_score +
        s.communication_score +
        s.culture_score +
        s.segment_score) /
        4,
    0
  );
  return (total / list.length).toFixed(1);
}

export function KanbanBoard({
  initialApplications,
  jobs,
  initialJobId,
  whatsappTemplates,
  defaultBenefits,
}: KanbanBoardProps) {
  const [applications, setApplications] =
    useState<Application[]>(initialApplications);
  const [selectedJobId, setSelectedJobId] = useState<string>(initialJobId);
  const [search, setSearch] = useState("");
  const [onlyAdherent, setOnlyAdherent] = useState(false);

  // Comparador lado a lado (2 a 4 finalistas)
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareModalOpen, setCompareModalOpen] = useState(false);

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<ApplicationStage | null>(
    null
  );

  // Drawer
  const [selectedAppId, setSelectedAppId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>("resumo");
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    whatsappTemplates[0]?.id || ""
  );

  // Inline PDF preview + RAG Copilot
  const [resumeUrl, setResumeUrl] = useState<string | null>(null);
  const [loadingResume, setLoadingResume] = useState(false);
  const [analyzingRagAppId, setAnalyzingRagAppId] = useState<string | null>(null);
  const activeAppIdRef = useRef<string | null>(null);

  // Email composer
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  const [sendingEmail, setSendingEmail] = useState(false);
  const [drawerMsg, setDrawerMsg] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  function showToast(type: ToastMessage["type"], text: string) {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  }

  // Notes
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Scorecard form
  const [scTech, setScTech] = useState(5);
  const [scComm, setScComm] = useState(5);
  const [scCulture, setScCulture] = useState(5);
  const [scSegment, setScSegment] = useState(4);
  const [scRec, setScRec] = useState<ScorecardRecommendation>("strong_yes");
  const [scSummary, setScSummary] = useState("");
  const [savingScorecard, setSavingScorecard] = useState(false);

  // Interview form
  const [ivInterviewer, setIvInterviewer] = useState("");
  const [ivDateTime, setIvDateTime] = useState("");
  const [ivDuration, setIvDuration] = useState("45");
  const [ivFormat, setIvFormat] = useState<InterviewFormat>("online");
  const [ivLocation, setIvLocation] = useState("");
  const [ivNotes, setIvNotes] = useState("");
  const [savingInterview, setSavingInterview] = useState(false);

  // Offer Letter form (Aprovação / Proposta)
  const [offerSalary, setOfferSalary] = useState("");
  const [offerType, setOfferType] = useState<EmploymentType>("clt");
  const [offerSchedule, setOfferSchedule] = useState(
    "Segunda a Sexta, das 08h às 18h"
  );
  const [offerStartDate, setOfferStartDate] = useState("");
  const [offerBenefits, setOfferBenefits] = useState(defaultBenefits);
  const [offerWelcome, setOfferWelcome] = useState("");
  const [offerSendEmail, setOfferSendEmail] = useState(true);
  const [savingOffer, setSavingOffer] = useState(false);
  const [copiedOfferLink, setCopiedOfferLink] = useState(false);

  // Rejection / Humanized Closure form
  const [rejReason, setRejReason] = useState(REJECTION_REASONS[1].id);
  const [rejFeedback, setRejFeedback] = useState("");
  const [rejKeepPool, setRejKeepPool] = useState(true);
  const [rejSendEmail, setRejSendEmail] = useState(true);
  const [rejTargetStage, setRejTargetStage] = useState<
    "reprovado" | "banco_talentos"
  >("reprovado");
  const [savingRejection, setSavingRejection] = useState(false);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (selectedJobId !== "all" && app.job_id !== selectedJobId) {
        return false;
      }
      if (onlyAdherent && app.knockout_passed === false) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        app.candidate?.full_name || "",
        app.candidate?.email || "",
        app.protocol,
        app.job?.title || "",
        app.utm_source || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [applications, selectedJobId, onlyAdherent, search]);

  const selectedApp = useMemo(
    () => applications.find((a) => a.id === selectedAppId) || null,
    [applications, selectedAppId]
  );

  const comparedApps = useMemo(
    () => applications.filter((a) => compareIds.includes(a.id)),
    [applications, compareIds]
  );

  // Fecha Drawer ou Modal de Comparação com tecla ESC
  useEffect(() => {
    if (!selectedAppId && !compareModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (compareModalOpen) setCompareModalOpen(false);
        else if (selectedAppId) setSelectedAppId(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedAppId, compareModalOpen]);

  async function selectDrawerTab(nextTab: DrawerTab, appOverride?: Application) {
    setDrawerTab(nextTab);
    const targetApp = appOverride || selectedApp;
    const path = targetApp?.resume_path || targetApp?.candidate?.resume_path;
    if (nextTab === "curriculo" && path && targetApp) {
      const requestedId = targetApp.id;
      setLoadingResume(true);
      setResumeUrl(null);
      try {
        const r = await fetch(`/api/admin/resumes?path=${encodeURIComponent(path)}`);
        const data = await r.json();
        if (activeAppIdRef.current !== requestedId) return;
        if (r.ok && data.url) setResumeUrl(data.url);
        else showToast("error", data.error || "Não foi possível carregar o PDF.");
      } catch {
        if (activeAppIdRef.current === requestedId) {
          showToast("error", "Erro ao carregar currículo.");
        }
      } finally {
        if (activeAppIdRef.current === requestedId) {
          setLoadingResume(false);
        }
      }
    }
  }

  async function handleRunRagAnalysis() {
    if (!selectedApp) return;
    const targetId = selectedApp.id;
    setAnalyzingRagAppId(targetId);
    try {
      const res = await fetch(`/api/admin/applications/${targetId}/ai-analysis`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.analysis) {
        showToast("error", data.error || "Não foi possível executar a análise RAG.");
        return;
      }
      setApplications((prev) =>
        prev.map((a) =>
          a.id === targetId
            ? {
                ...a,
                ai_affinity_score: data.analysis.affinityScore,
                ai_analysis: data.analysis,
                ai_analyzed_at: data.analysis.generatedAt,
              }
            : a
        )
      );
      showToast(
        "success",
        `Análise RAG concluída (${data.analysis.affinityScore}% de afinidade).`
      );
    } catch {
      showToast("error", "Erro de conexão ao executar Copiloto RAG.");
    } finally {
      setAnalyzingRagAppId((cur) => (cur === targetId ? null : cur));
    }
  }

  async function handleBulkMove(targetStage: ApplicationStage) {
    if (compareIds.length === 0) return;
    setBulkBusy(true);
    try {
      const outcomes = await Promise.all(
        compareIds.map(async (id) => {
          try {
            const res = await fetch(`/api/admin/applications/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ stage: targetStage }),
            });
            return { id, ok: res.ok };
          } catch {
            return { id, ok: false };
          }
        })
      );
      const succeededIds = outcomes.filter((o) => o.ok).map((o) => o.id);
      const failedCount = outcomes.length - succeededIds.length;
      if (succeededIds.length > 0) {
        const nowIso = new Date().toISOString();
        setApplications((prev) =>
          prev.map((a) =>
            succeededIds.includes(a.id)
              ? { ...a, stage: targetStage, stage_entered_at: nowIso }
              : a
          )
        );
        showToast(
          failedCount > 0 ? "info" : "success",
          failedCount > 0
            ? `${succeededIds.length} movido(s); ${failedCount} falhou(aram).`
            : `${succeededIds.length} candidato(s) movido(s) para ${STAGE_MAP[targetStage].label}.`
        );
        setCompareIds((prev) => prev.filter((id) => !succeededIds.includes(id)));
      } else {
        showToast("error", "Não foi possível mover os candidatos selecionados.");
      }
    } catch {
      showToast("error", "Erro ao executar movimentação em massa.");
    } finally {
      setBulkBusy(false);
    }
  }

  async function handleUpdateInterviewStatus(
    interviewId: string,
    status: "completed" | "cancelled"
  ) {
    if (!selectedApp) return;
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/interviews`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ interview_id: interviewId, status }),
        }
      );
      const data = await res.json();
      if (res.ok && data.interview) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id
              ? {
                  ...a,
                  interviews: (a.interviews || []).map((iv) =>
                    iv.id === interviewId ? data.interview : iv
                  ),
                }
              : a
          )
        );
        showToast(
          "success",
          status === "completed"
            ? "Entrevista marcada como concluída."
            : "Entrevista cancelada."
        );
      }
    } catch {
      showToast("error", "Erro ao atualizar entrevista.");
    }
  }

  function openDrawer(app: Application, initialTab: DrawerTab = "resumo") {
    activeAppIdRef.current = app.id;
    setSelectedAppId(app.id);
    setDrawerTab(initialTab);
    setResumeUrl(null);
    setShowEmailForm(false);
    setDrawerMsg(null);

    const matchingTpl =
      whatsappTemplates.find((t) => t.stage === app.stage) ||
      whatsappTemplates[0];
    if (matchingTpl) {
      setSelectedTemplateId(matchingTpl.id);
      setEmailSubject(
        `${brand.companyName} — ${matchingTpl.label} (${app.job?.title || "Vaga"})`
      );
      setEmailBody(interpolateTemplate(matchingTpl.body, app));
    }

    // Preenche defaults da Carta Proposta e Feedback
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 10);
    setOfferStartDate(
      app.offer?.start_date || nextWeek.toISOString().slice(0, 10)
    );
    if (app.offer) {
      setOfferSalary(String(app.offer.salary_amount));
      setOfferType(app.offer.employment_type);
      setOfferSchedule(app.offer.work_schedule);
      setOfferBenefits(app.offer.benefits_summary);
      setOfferWelcome(app.offer.welcome_message || "");
    } else {
      // Reset explícito evita vazamento de salário/regime do candidato anterior (P0)
      setOfferSalary("");
      setOfferType("clt");
      setOfferSchedule("Segunda a Sexta, das 08h às 18h");
      setOfferBenefits(defaultBenefits);
      setOfferWelcome(
        `Olá ${app.candidate?.full_name?.split(" ")[0] || ""}! Ficamos muito impressionados com seu desempenho nas entrevistas e temos o prazer de formalizar nossa proposta para você fazer parte da ${brand.companyName}.`
      );
    }

    const firstName = app.candidate?.full_name?.split(" ")[0] || "Candidato(a)";
    setRejReason(app.rejection_reason || REJECTION_REASONS[1].id);
    setRejKeepPool(app.keep_in_talent_pool ?? true);
    setRejFeedback(
      app.candidate_feedback ||
        `Olá ${firstName}, agradecemos sinceramente pelo seu tempo e dedicação no processo seletivo para ${app.job?.title || "nossa vaga"} na ${brand.companyName}. Neste momento avançamos com outro perfil cuja experiência estava mais aderente às demandas imediatas da posição, mas gostamos da sua trajetória e manteremos seu currículo ativo em nosso Banco de Talentos prioritário para novas oportunidades!`
    );
  }

  function toggleCompare(appId: string) {
    setCompareIds((prev) => {
      if (prev.includes(appId)) return prev.filter((id) => id !== appId);
      if (prev.length >= 4) return prev;
      return [...prev, appId];
    });
  }

  async function moveApplication(appId: string, newStage: ApplicationStage) {
    const prevApp = applications.find((a) => a.id === appId);
    if (!prevApp || prevApp.stage === newStage) return;

    const nowIso = new Date().toISOString();
    setApplications((prev) =>
      prev.map((a) =>
        a.id === appId
          ? { ...a, stage: newStage, stage_entered_at: nowIso }
          : a
      )
    );

    try {
      const res = await fetch(`/api/admin/applications/${appId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: newStage }),
      });

      if (!res.ok) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === appId
              ? {
                  ...a,
                  stage: prevApp.stage,
                  stage_entered_at: prevApp.stage_entered_at,
                }
              : a
          )
        );
        showToast("error", "Não foi possível mover a candidatura.");
      }
    } catch {
      setApplications((prev) =>
        prev.map((a) =>
          a.id === appId
            ? {
                ...a,
                stage: prevApp.stage,
                stage_entered_at: prevApp.stage_entered_at,
              }
            : a
        )
      );
      showToast("error", "Erro de conexão ao mover candidatura.");
    }
  }

  async function updateRating(appId: string, rating: number) {
    setApplications((prev) =>
      prev.map((a) => (a.id === appId ? { ...a, rating } : a))
    );
    await fetch(`/api/admin/applications/${appId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating }),
    });
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp || !noteInput.trim()) return;
    setSavingNote(true);
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content: noteInput.trim() }),
        }
      );
      const data = await res.json();
      if (res.ok && data.note) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id
              ? { ...a, notes: [data.note, ...(a.notes || [])] }
              : a
          )
        );
        setNoteInput("");
      }
    } finally {
      setSavingNote(false);
    }
  }

  async function handleSaveScorecard(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp) return;
    setSavingScorecard(true);
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/scorecards`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            technical_score: scTech,
            communication_score: scComm,
            culture_score: scCulture,
            segment_score: scSegment,
            recommendation: scRec,
            summary: scSummary,
          }),
        }
      );
      const data = await res.json();
      if (res.ok && data.scorecard) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id
              ? { ...a, scorecards: [data.scorecard, ...(a.scorecards || [])] }
              : a
          )
        );
        setScSummary("");
        setDrawerMsg("Scorecard estruturado salvo com sucesso!");
      }
    } finally {
      setSavingScorecard(false);
    }
  }

  async function handleScheduleInterview(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp || !ivInterviewer.trim() || !ivDateTime) return;
    setSavingInterview(true);
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/interviews`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            interviewer_name: ivInterviewer.trim(),
            scheduled_at: ivDateTime,
            duration_minutes: Number(ivDuration) || 45,
            format: ivFormat,
            location_or_link: ivLocation.trim(),
            notes: ivNotes.trim(),
          }),
        }
      );
      const data = await res.json();
      if (res.ok && data.interview) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id
              ? { ...a, interviews: [data.interview, ...(a.interviews || [])] }
              : a
          )
        );
        setIvInterviewer("");
        setIvDateTime("");
        setIvLocation("");
        setIvNotes("");
        setDrawerMsg("Entrevista agendada! Você já pode baixar o convite .ics.");
      }
    } finally {
      setSavingInterview(false);
    }
  }

  async function handleSendEmail(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp) return;
    setSendingEmail(true);
    setDrawerMsg(null);
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subject: emailSubject, body: emailBody }),
        }
      );
      const data = await res.json();
      setDrawerMsg(data.message || data.error || "Status desconhecido.");
      if (res.ok) setShowEmailForm(false);
    } finally {
      setSendingEmail(false);
    }
  }

  async function handleCreateOffer(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp) return;
    setSavingOffer(true);
    setDrawerMsg(null);
    try {
      const res = await fetch(
        `/api/admin/applications/${selectedApp.id}/offer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            salary_amount: Number(offerSalary),
            employment_type: offerType,
            work_schedule: offerSchedule,
            start_date: offerStartDate,
            benefits_summary: offerBenefits,
            welcome_message: offerWelcome,
            send_email: offerSendEmail,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setDrawerMsg(data.error || "Erro ao gerar Carta Proposta.");
        return;
      }

      setApplications((prev) =>
        prev.map((a) =>
          a.id === selectedApp.id
            ? {
                ...a,
                stage: a.stage === "contratado" ? "contratado" : "proposta",
                offer: data.offer,
              }
            : a
        )
      );
      setDrawerMsg(
        `Carta Proposta Digital emitida! ${data.emailSent ? "E-mail enviado automaticamente via SMTP/Mailpit." : "Copie o link abaixo para enviar ao candidato."}`
      );
    } finally {
      setSavingOffer(false);
    }
  }

  async function handleFinalizeRejection(e: FormEvent) {
    e.preventDefault();
    if (!selectedApp) return;
    setSavingRejection(true);
    setDrawerMsg(null);
    try {
      const res = await fetch(`/api/admin/applications/${selectedApp.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stage: rejTargetStage,
          rejection_reason: rejReason,
          candidate_feedback: rejFeedback,
          keep_in_talent_pool: rejKeepPool,
          send_feedback_email: rejSendEmail,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setApplications((prev) =>
          prev.map((a) =>
            a.id === selectedApp.id
              ? {
                  ...a,
                  stage: rejTargetStage,
                  rejection_reason: rejReason,
                  candidate_feedback: rejFeedback,
                  keep_in_talent_pool: rejKeepPool,
                }
              : a
          )
        );
        setDrawerMsg(
          `Processo finalizado com transparência (${STAGE_MAP[rejTargetStage].label}). ${data.emailSent ? "E-mail de feedback enviado!" : "Feedback disponível no portal /acompanhar."}`
        );
      }
    } finally {
      setSavingRejection(false);
    }
  }

  function handleDragStart(e: DragEvent, appId: string) {
    setDraggingId(appId);
    e.dataTransfer.setData("text/plain", appId);
    e.dataTransfer.effectAllowed = "move";
  }

  function handleDragOver(e: DragEvent, stageId: ApplicationStage) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stageId) setDragOverStage(stageId);
  }

  function handleDrop(e: DragEvent, stageId: ApplicationStage) {
    e.preventDefault();
    const appId = e.dataTransfer.getData("text/plain") || draggingId;
    setDraggingId(null);
    setDragOverStage(null);
    if (!appId) return;

    // Se arrastou para Reprovado, abre o Drawer na aba Decisão para incentivar o feedback humanizado!
    if (stageId === "reprovado") {
      const target = applications.find((a) => a.id === appId);
      if (target) {
        setRejTargetStage("reprovado");
        openDrawer(target, "decisao");
        return;
      }
    }
    moveApplication(appId, stageId);
  }

  const activeTemplate =
    whatsappTemplates.find((t) => t.id === selectedTemplateId) ||
    whatsappTemplates[0];

  const activeResumePath =
    selectedApp?.resume_path || selectedApp?.candidate?.resume_path || null;

  const offerPublicUrl = selectedApp?.offer
    ? `${typeof window !== "undefined" ? window.location.origin : brand.appUrl}/proposta/${selectedApp.offer.token}`
    : null;

  return (
    <div className="space-y-4">
      {/* Barra de Filtros + Botão Comparar Finalistas */}
      <div className="card-enterprise flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94a3b8]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar por candidato, e-mail, protocolo, canal UTM ou vaga..."
            className="form-input pl-9 text-xs"
          />
        </div>

        <select
          value={selectedJobId}
          onChange={(e) => setSelectedJobId(e.target.value)}
          className="form-input lg:w-72 text-xs"
        >
          <option value="all">Todas as vagas ({applications.length})</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title} ({j.departmentName})
            </option>
          ))}
        </select>

        <label className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs font-semibold text-[#334155]">
          <input
            type="checkbox"
            checked={onlyAdherent}
            onChange={(e) => setOnlyAdherent(e.target.checked)}
            className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
          />
          Somente aderentes
        </label>

        {compareIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkMove("triagem")}
              className="btn-secondary min-h-9 px-2.5 text-xs"
            >
              Mover Triagem ({compareIds.length})
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => handleBulkMove("banco_talentos")}
              className="btn-secondary min-h-9 px-2.5 text-xs"
            >
              Banco Talentos
            </button>
            <button
              type="button"
              disabled={compareIds.length < 2}
              onClick={() => setCompareModalOpen(true)}
              className="btn-primary min-h-9 text-xs"
            >
              <Columns3 className="h-4 w-4" />
              Comparar ({compareIds.length})
            </button>
            <button
              type="button"
              aria-label="Limpar seleção"
              onClick={() => setCompareIds([])}
              title="Limpar seleção"
              className="btn-secondary min-h-9 px-2.5 text-xs"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Colunas do Kanban */}
      <div className="flex gap-3.5 overflow-x-auto pb-4">
        {PIPELINE_STAGES.map((stage) => {
          const colApps = filteredApps.filter((a) => a.stage === stage.id);
          const isOver = dragOverStage === stage.id;

          return (
            <div
              key={stage.id}
              onDragOver={(e) => handleDragOver(e, stage.id)}
              onDragLeave={() => setDragOverStage(null)}
              onDrop={(e) => handleDrop(e, stage.id)}
              className={`flex w-76 shrink-0 flex-col rounded-lg border transition-colors ${
                isOver
                  ? "border-[#2f3e68] bg-[#eef2ff]/60"
                  : "border-[#e2e8f0] bg-[#f1f5f9]/70"
              }`}
            >
              <div className="flex items-center justify-between rounded-t-lg border-b border-[#e2e8f0] bg-white px-3.5 py-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: stage.accentHex }}
                  />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#0f172a]">
                    {stage.label}
                  </h3>
                </div>
                <span className="rounded-full bg-[#f1f5f9] px-2 py-0.5 font-mono text-[11px] font-bold text-[#475569]">
                  {colApps.length}
                </span>
              </div>

              <div className="flex-1 space-y-2.5 p-2.5 min-h-[260px]">
                {colApps.length === 0 ? (
                  <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-[#cbd5e1] text-[11px] text-[#94a3b8]">
                    Arraste candidatos aqui
                  </div>
                ) : (
                  colApps.map((app) => {
                    const isSelectedCompare = compareIds.includes(app.id);
                    const scAvg = getScorecardAvg(app);

                    return (
                      <div
                        key={app.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, app.id)}
                        onDragEnd={() => {
                          setDraggingId(null);
                          setDragOverStage(null);
                        }}
                        onClick={() => openDrawer(app)}
                        className={`group cursor-pointer rounded-lg border bg-white p-3.5 shadow-xs transition-all hover:border-[#2f3e68]/50 hover:shadow-md ${
                          isSelectedCompare
                            ? "border-[#0284c7] ring-2 ring-[#0284c7]/20"
                            : "border-[#e2e8f0]"
                        } ${draggingId === app.id ? "opacity-50" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-[13px] font-bold text-[#0f172a] group-hover:text-[#2f3e68]">
                            {app.candidate?.full_name}
                          </p>
                          <div className="flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={isSelectedCompare}
                              title="Selecionar para comparar lado a lado"
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => toggleCompare(app.id)}
                              className="h-3.5 w-3.5 rounded border-[#cbd5e1] text-[#2f3e68] cursor-pointer"
                            />
                            <GripVertical className="h-4 w-4 shrink-0 text-[#cbd5e1] group-hover:text-[#94a3b8]" />
                          </div>
                        </div>

                        <p className="mt-0.5 line-clamp-1 text-xs text-[#64748b]">
                          {app.job?.title}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {app.offer ? (
                            <span
                              className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                app.offer.status === "accepted"
                                  ? "bg-[#d1fae5] text-[#065f46]"
                                  : app.offer.status === "declined"
                                    ? "bg-[#fff1f2] text-[#be123c]"
                                    : app.offer.status === "expired"
                                      ? "bg-[#f1f5f9] text-[#475569]"
                                      : "bg-[#f0f9ff] text-[#0369a1]"
                              }`}
                            >
                              <FileCheck2 className="h-2.5 w-2.5" />
                              {app.offer.status === "accepted"
                                ? "Proposta aceita"
                                : app.offer.status === "declined"
                                  ? "Proposta recusada"
                                  : app.offer.status === "expired"
                                    ? "Proposta expirada"
                                    : "Proposta enviada"}
                            </span>
                          ) : app.knockout_passed === false ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#fffbeb] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#b45309]">
                              <AlertTriangle className="h-2.5 w-2.5" />
                              Requisito {app.screening_score ?? 0}%
                            </span>
                          ) : app.ai_affinity_score !== null &&
                            app.ai_affinity_score !== undefined ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#eef2ff] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#2f3e68]">
                              <Sparkles className="h-2.5 w-2.5" />
                              RAG {app.ai_affinity_score}%
                            </span>
                          ) : scAvg ? (
                            <span className="inline-flex items-center gap-1 rounded bg-[#f1f5f9] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#334155]">
                              Scorecard {scAvg}/5
                            </span>
                          ) : app.screening_score !== null &&
                            app.screening_score !== undefined ? (
                            <span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#047857]">
                              Aderência {app.screening_score}%
                            </span>
                          ) : null}

                          {(() => {
                            const aging = computeStageAging(
                              app.stage,
                              app.stage_entered_at || app.created_at
                            );
                            if (aging.status === "ok") return null;
                            return (
                              <span
                                title={`Tempo na etapa atual: ${aging.days} dia(s) (SLA ideal: ${aging.slaDays}d)`}
                                className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                                  aging.status === "overdue"
                                    ? "bg-[#fff1f2] text-[#be123c]"
                                    : "bg-[#fffbeb] text-[#b45309]"
                                }`}
                              >
                                <Clock className="h-2.5 w-2.5" />
                                {aging.days}d
                              </span>
                            );
                          })()}
                        </div>

                        <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#64748b]">
                          <span className="font-mono">{app.protocol}</span>
                          <span>{formatDateBR(app.created_at)}</span>
                        </div>

                        <div className="mt-2 flex items-center justify-between border-t border-[#f1f5f9] pt-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-3.5 w-3.5 ${
                                  (app.rating || 0) >= star
                                    ? "fill-[#d97706] text-[#d97706]"
                                    : "text-[#e2e8f0]"
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center gap-1.5">
                            {app.candidate?.is_pcd && (
                              <span className="rounded bg-[#ecfdf5] px-1.5 py-0.5 text-[10px] font-bold text-[#047857]">
                                PcD
                              </span>
                            )}
                            {(app.resume_path || app.candidate?.resume_path) && (
                              <FileText className="h-3.5 w-3.5 text-[#2f3e68]" />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal Comparador Lado a Lado de Finalistas */}
      {compareModalOpen && comparedApps.length >= 2 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Comparação de Finalistas"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCompareModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c1427]/55 p-4 backdrop-blur-[1px]"
        >
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-lg border border-[#e2e8f0] bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#e2e8f0] pb-4">
              <div>
                <p className="enterprise-page-badge">
                  <Columns3 className="h-3.5 w-3.5" />
                  MATRIZ DE DECISÃO LADO A LADO
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#0f172a]">
                  Comparação de Finalistas ({comparedApps.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCompareModalOpen(false)}
                className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#e2e8f0] bg-[#f8fafc]">
                    <th className="w-40 px-3 py-3 font-bold uppercase text-[#64748b]">
                      Critério
                    </th>
                    {comparedApps.map((app) => (
                      <th key={app.id} className="px-3 py-3">
                        <p className="text-sm font-bold text-[#0f172a]">
                          {app.candidate?.full_name}
                        </p>
                        <p className="font-mono text-[11px] font-normal text-[#64748b]">
                          {app.protocol}
                        </p>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9]">
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Etapa Atual
                    </td>
                    {comparedApps.map((app) => {
                      const st = STAGE_MAP[app.stage];
                      return (
                        <td key={app.id} className="px-3 py-2.5">
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: st.badgeBg,
                              color: st.badgeFg,
                            }}
                          >
                            {st.label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Aderência Triagem
                    </td>
                    {comparedApps.map((app) => (
                      <td
                        key={app.id}
                        className={`px-3 py-2.5 font-mono font-bold ${
                          app.knockout_passed === false
                            ? "text-[#b45309]"
                            : "text-[#047857]"
                        }`}
                      >
                        {app.screening_score ?? 100}%{" "}
                        {app.knockout_passed === false && "(Alerta Knockout)"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Média Scorecard
                    </td>
                    {comparedApps.map((app) => {
                      const avg = getScorecardAvg(app);
                      const lastRec = app.scorecards?.[0]?.recommendation;
                      return (
                        <td key={app.id} className="px-3 py-2.5">
                          {avg ? (
                            <span className="font-mono font-bold text-[#2f3e68]">
                              {avg} / 5.0{" "}
                              {lastRec &&
                                `(${RECOMMENDATION_LABELS[lastRec].label})`}
                            </span>
                          ) : (
                            <span className="text-[#94a3b8]">Sem avaliação</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Estrelas RH
                    </td>
                    {comparedApps.map((app) => (
                      <td key={app.id} className="px-3 py-2.5 font-semibold">
                        {app.rating ? `${app.rating} ★` : "—"}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Cidade / UF
                    </td>
                    {comparedApps.map((app) => (
                      <td key={app.id} className="px-3 py-2.5 text-[#334155]">
                        {app.candidate?.city} - {app.candidate?.state}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-[#475569]">
                      Resumo / Respostas
                    </td>
                    {comparedApps.map((app) => (
                      <td
                        key={app.id}
                        className="max-w-xs px-3 py-2.5 text-[#475569]"
                      >
                        <p className="line-clamp-3">
                          {app.candidate?.professional_summary ||
                            Object.values(app.answers || {}).join(" • ") ||
                            "—"}
                        </p>
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="px-3 py-3 font-semibold text-[#475569]">
                      Decisão Rápida
                    </td>
                    {comparedApps.map((app) => (
                      <td key={app.id} className="px-3 py-3">
                        <button
                          type="button"
                          onClick={() => {
                            setCompareModalOpen(false);
                            openDrawer(app, "decisao");
                          }}
                          className="btn-primary min-h-8 px-3 py-1 text-xs"
                        >
                          Proposta / Finalizar
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Lateral Enterprise com 5 Abas */}
      {selectedApp && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${selectedApp.candidate?.full_name || "Candidato"}`}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <button
            type="button"
            aria-label="Fechar detalhes"
            className="flex-1 bg-[#0c1427]/45 backdrop-blur-[1px]"
            onClick={() => setSelectedAppId(null)}
          />
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#e2e8f0] px-6 py-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#2f3e68]">
                    {selectedApp.protocol}
                  </span>
                  {selectedApp.screening_score !== null &&
                    selectedApp.screening_score !== undefined && (
                      <span
                        className={`status-badge ${
                          selectedApp.knockout_passed !== false
                            ? "badge-success"
                            : "badge-warning"
                        }`}
                      >
                        Aderência {selectedApp.screening_score}%
                      </span>
                    )}
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                    style={{
                      backgroundColor: STAGE_MAP[selectedApp.stage].badgeBg,
                      color: STAGE_MAP[selectedApp.stage].badgeFg,
                    }}
                  >
                    {STAGE_MAP[selectedApp.stage].label}
                  </span>
                </div>
                <h2 className="mt-1 text-xl font-semibold text-[#0f172a]">
                  {selectedApp.candidate?.full_name}
                </h2>
                <p className="text-xs text-[#64748b]">
                  {selectedApp.job?.title} &bull; Canal:{" "}
                  <strong className="font-mono">
                    {selectedApp.utm_source || "portal"}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                aria-label="Fechar painel do candidato"
                onClick={() => setSelectedAppId(null)}
                className="rounded-lg p-1.5 text-[#64748b] hover:bg-[#f1f5f9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 5 Abas do Drawer */}
            <div
              className="ds-abas !mb-0 px-4 pt-1"
              role="tablist"
              aria-label="Seções do candidato"
            >
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "resumo"}
                onClick={() => selectDrawerTab("resumo")}
                className="ds-aba !px-3"
              >
                <User className="h-3.5 w-3.5" />
                Resumo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "rag"}
                onClick={() => selectDrawerTab("rag")}
                className="ds-aba !px-3"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Copiloto RAG
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "curriculo"}
                onClick={() => selectDrawerTab("curriculo")}
                className="ds-aba !px-3"
              >
                <FileText className="h-3.5 w-3.5" />
                PDF
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "scorecard"}
                onClick={() => selectDrawerTab("scorecard")}
                className="ds-aba !px-3"
              >
                <ClipboardCheck className="h-3.5 w-3.5" />
                Scorecard ({selectedApp.scorecards?.length || 0})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "entrevistas"}
                onClick={() => selectDrawerTab("entrevistas")}
                className="ds-aba !px-3"
              >
                <Calendar className="h-3.5 w-3.5" />
                Agenda &amp; Notas
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={drawerTab === "decisao"}
                onClick={() => selectDrawerTab("decisao")}
                className="ds-aba !px-3"
              >
                <Award className="h-3.5 w-3.5" />
                Proposta &amp; Decisão
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {drawerMsg && (
                <div className="flex items-center gap-2 rounded-lg border border-[#bae6fd] bg-[#f0f9ff] px-3.5 py-2.5 text-xs font-semibold text-[#0369a1]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{drawerMsg}</span>
                </div>
              )}

              {/* ABA 1B: COPILOTO RAG (TRIAGEM EXPLICÁVEL + ROTEIRO DE ENTREVISTA) */}
              {drawerTab === "rag" && (
                <div className="space-y-4">
                  <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                          Copiloto RAG &amp; Afinidade Explicável
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748b]">
                          Cruza requisitos da vaga com resumo, respostas de
                          triagem e texto extraído do currículo PDF.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleRunRagAnalysis}
                        disabled={analyzingRagAppId === selectedApp.id}
                        className="btn-primary min-h-9 px-3.5 text-xs"
                      >
                        {analyzingRagAppId === selectedApp.id ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Analisando...
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3.5 w-3.5" />
                            {selectedApp.ai_analysis
                              ? "Atualizar Análise RAG"
                              : "Analisar Aderência (RAG)"}
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-start gap-2 rounded-md border border-[#cbd5e1] bg-white px-3 py-2 text-[11px] text-[#475569]">
                      <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                      <span>
                        <strong>Governança LGPD (Art. 20):</strong> apoio
                        consultivo baseado apenas em evidências do candidato. A
                        decisão de avançar ou encerrar é sempre humana.
                      </span>
                    </div>
                  </div>

                  {selectedApp.ai_analysis ? (
                    <div className="space-y-4">
                      {/* Score + Resumo */}
                      <div className="card-enterprise p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-xs font-semibold text-[#64748b]">
                            Motor: {selectedApp.ai_analysis.model}
                          </span>
                          <span
                            className={`rounded-full px-3 py-1 font-mono text-xs font-bold ${
                              selectedApp.ai_analysis.affinityScore >= 75
                                ? "bg-[#d1fae5] text-[#065f46]"
                                : selectedApp.ai_analysis.affinityScore >= 50
                                  ? "bg-[#eef2ff] text-[#2f3e68]"
                                  : "bg-[#fffbeb] text-[#b45309]"
                            }`}
                          >
                            {selectedApp.ai_analysis.affinityScore}% de afinidade
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#334155]">
                          {selectedApp.ai_analysis.summary}
                        </p>
                        {selectedApp.ai_analysis.matchedSkills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {selectedApp.ai_analysis.matchedSkills.map((sk) => (
                              <span
                                key={sk}
                                className="rounded bg-[#f1f5f9] px-2 py-0.5 text-[11px] font-semibold text-[#334155]"
                              >
                                {sk}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Requisitos Atendidos vs Lacunas */}
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#a7f3d0] bg-[#ecfdf5]/60 p-3.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#047857]">
                            Pontos Aderentes (
                            {selectedApp.ai_analysis.matchedRequirements.length})
                          </p>
                          <ul className="mt-2 space-y-1.5 text-xs text-[#065f46]">
                            {selectedApp.ai_analysis.matchedRequirements.length >
                            0 ? (
                              selectedApp.ai_analysis.matchedRequirements.map(
                                (item, i) => (
                                  <li key={i} className="flex items-start gap-1.5">
                                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                    <span>{item}</span>
                                  </li>
                                )
                              )
                            ) : (
                              <li className="text-[#475569]">
                                Evidências textuais limitadas — validar na
                                entrevista.
                              </li>
                            )}
                          </ul>
                        </div>

                        <div className="rounded-lg border border-[#fde68a] bg-[#fffbeb]/60 p-3.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#b45309]">
                            Lacunas a Investigar (
                            {selectedApp.ai_analysis.gaps.length})
                          </p>
                          <ul className="mt-2 space-y-1.5 text-xs text-[#92400e]">
                            {selectedApp.ai_analysis.gaps.length > 0 ? (
                              selectedApp.ai_analysis.gaps.map((item, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                                  <span>{item}</span>
                                </li>
                              ))
                            ) : (
                              <li className="text-[#047857]">
                                Nenhuma lacuna crítica detectada nos requisitos.
                              </li>
                            )}
                          </ul>
                        </div>
                      </div>

                      {/* Perguntas Sugeridas para a Entrevista */}
                      <div className="card-enterprise p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                            Roteiro de Entrevista Personalizado
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(
                                selectedApp.ai_analysis!.suggestedQuestions
                                  .map((q, i) => `${i + 1}. ${q}`)
                                  .join("\n")
                              );
                              showToast(
                                "success",
                                "Roteiro de perguntas copiado!"
                              );
                            }}
                            className="btn-secondary min-h-7 px-2.5 py-1 text-[11px]"
                          >
                            <Copy className="h-3 w-3" />
                            Copiar roteiro
                          </button>
                        </div>
                        <ol className="space-y-2 text-xs text-[#334155] list-decimal pl-4">
                          {selectedApp.ai_analysis.suggestedQuestions.map(
                            (q, i) => (
                              <li key={i} className="leading-relaxed">
                                {q}
                              </li>
                            )
                          )}
                        </ol>
                      </div>

                      {/* Citações / Evidências Recuperadas */}
                      {selectedApp.ai_analysis.citations.length > 0 && (
                        <div className="rounded-lg border border-[#e2e8f0] bg-white p-3.5 space-y-2">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                            Evidências Recuperadas (Retrieval)
                          </p>
                          <div className="space-y-1.5">
                            {selectedApp.ai_analysis.citations.map((c, i) => (
                              <div
                                key={i}
                                className="rounded bg-[#f8fafc] px-2.5 py-1.5 text-[11px] text-[#475569]"
                              >
                                <span className="font-bold uppercase text-[#2f3e68] mr-1.5">
                                  [{c.source}]
                                </span>
                                {c.excerpt}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-[#cbd5e1] p-8 text-center text-xs text-[#64748b]">
                      Clique em <strong>Analisar Aderência (RAG)</strong> acima
                      para extrair competências do currículo, pontuar aderência
                      explicável e gerar perguntas sob medida para a entrevista.
                    </div>
                  )}
                </div>
              )}

              {/* ABA 1: RESUMO */}
              {drawerTab === "resumo" && (
                <>
                  <div className="grid grid-cols-1 gap-4 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 sm:grid-cols-2">
                    <div>
                      <label className="form-label">Etapa do Funil</label>
                      <select
                        value={selectedApp.stage}
                        onChange={(e) => {
                          const next = e.target.value as ApplicationStage;
                          if (next === "reprovado") {
                            setRejTargetStage("reprovado");
                            setDrawerTab("decisao");
                          } else {
                            moveApplication(selectedApp.id, next);
                          }
                        }}
                        className="form-input text-xs font-semibold"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="form-label">Avaliação Rápida</label>
                      <div className="flex min-h-[42px] items-center gap-1 rounded-lg border border-[#cbd5e1] bg-white px-3">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => updateRating(selectedApp.id, star)}
                            className="p-0.5 cursor-pointer"
                            aria-label={`Nota ${star}`}
                          >
                            <Star
                              className={`h-5 w-5 ${
                                (selectedApp.rating || 0) >= star
                                  ? "fill-[#d97706] text-[#d97706]"
                                  : "text-[#cbd5e1] hover:text-[#d97706]"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 text-xs text-[#334155] sm:grid-cols-2">
                    <p className="flex items-center gap-2">
                      <Mail className="h-4 w-4 text-[#94a3b8]" />
                      {selectedApp.candidate?.email}
                    </p>
                    <p className="flex items-center gap-2">
                      <Phone className="h-4 w-4 text-[#94a3b8]" />
                      {formatPhoneBR(selectedApp.candidate?.phone || "")}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-[#94a3b8]" />
                      {selectedApp.candidate?.city} -{" "}
                      {selectedApp.candidate?.state}
                    </p>
                    {isSafeHttpUrl(selectedApp.candidate?.linkedin_url) && (
                      <a
                        href={selectedApp.candidate!.linkedin_url!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-[#2f3e68] hover:underline"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        LinkedIn / Portfólio
                      </a>
                    )}
                  </div>

                  <div className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                      Comunicação Rápida com o Candidato
                    </p>

                    {whatsappTemplates.length > 0 && (
                      <div>
                        <label className="form-label">
                          Template de mensagem
                        </label>
                        <select
                          value={selectedTemplateId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setSelectedTemplateId(id);
                            const tpl = whatsappTemplates.find(
                              (t) => t.id === id
                            );
                            if (tpl) {
                              setEmailSubject(
                                `${brand.companyName} — ${tpl.label} (${selectedApp.job?.title || "Vaga"})`
                              );
                              setEmailBody(
                                interpolateTemplate(tpl.body, selectedApp)
                              );
                            }
                          }}
                          className="form-input text-xs"
                        >
                          {whatsappTemplates.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {selectedApp.candidate?.phone && (
                        <a
                          href={buildWhatsAppUrl(
                            selectedApp.candidate.phone,
                            activeTemplate
                              ? interpolateTemplate(
                                  activeTemplate.body,
                                  selectedApp
                                )
                              : `Olá ${selectedApp.candidate.full_name.split(" ")[0]}, aqui é da ${brand.companyName}!`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-md bg-[#059669] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#047857]"
                        >
                          <MessageCircle className="h-4 w-4" />
                          Chamar no WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowEmailForm((prev) => !prev)}
                        className="btn-secondary min-h-9 text-xs"
                      >
                        <Mail className="h-4 w-4 text-[#2f3e68]" />
                        {showEmailForm
                          ? "Ocultar E-mail"
                          : "Enviar E-mail (SMTP)"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDrawerTab("decisao")}
                        className="btn-primary min-h-9 text-xs"
                      >
                        <Award className="h-4 w-4" />
                        Proposta / Finalizar
                      </button>
                    </div>

                    {showEmailForm && (
                      <form
                        onSubmit={handleSendEmail}
                        className="space-y-2.5 border-t border-[#e2e8f0] pt-3"
                      >
                        <input
                          type="text"
                          required
                          value={emailSubject}
                          onChange={(e) => setEmailSubject(e.target.value)}
                          placeholder="Assunto do e-mail"
                          className="form-input text-xs"
                        />
                        <textarea
                          rows={3}
                          required
                          value={emailBody}
                          onChange={(e) => setEmailBody(e.target.value)}
                          className="form-input min-h-[80px] py-2 text-xs"
                        />
                        <button
                          type="submit"
                          disabled={sendingEmail}
                          className="btn-primary text-xs"
                        >
                          {sendingEmail ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          Disparar E-mail agora
                        </button>
                      </form>
                    )}
                  </div>

                  {selectedApp.candidate?.professional_summary && (
                    <div>
                      <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                        Resumo Profissional
                      </h3>
                      <p className="rounded-lg bg-[#f8fafc] p-3.5 text-xs leading-relaxed text-[#334155]">
                        {selectedApp.candidate.professional_summary}
                      </p>
                    </div>
                  )}

                  {Object.keys(selectedApp.answers || {}).length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                        Respostas de Triagem
                      </h3>
                      <div className="space-y-2">
                        {Object.entries(selectedApp.answers).map(([q, ans]) => (
                          <div
                            key={q}
                            className="rounded-lg border border-[#e2e8f0] p-3 text-xs"
                          >
                            <p className="font-semibold text-[#475569]">{q}</p>
                            <p className="mt-1 font-bold text-[#0f172a]">
                              {ans}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* ABA 2: PDF EMBUTIDO */}
              {drawerTab === "curriculo" && (
                <div className="space-y-3">
                  {!activeResumePath ? (
                    <div className="rounded-lg border border-dashed border-[#cbd5e1] p-10 text-center text-xs text-[#64748b]">
                      Este candidato não anexou currículo em PDF.
                    </div>
                  ) : loadingResume ? (
                    <div className="flex h-64 items-center justify-center gap-2 text-xs text-[#64748b]">
                      <Loader2 className="h-5 w-5 animate-spin text-[#2f3e68]" />
                      Gerando link seguro temporário...
                    </div>
                  ) : resumeUrl ? (
                    <>
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-semibold text-[#334155]">
                          {selectedApp.resume_filename ||
                            selectedApp.candidate?.resume_filename ||
                            "curriculo.pdf"}
                        </p>
                        <a
                          href={resumeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-secondary min-h-8 px-3 py-1 text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Abrir em nova aba
                        </a>
                      </div>
                      <iframe
                        src={resumeUrl}
                        title="Visualizador de Currículo PDF"
                        className="h-[520px] w-full rounded-lg border border-[#e2e8f0] bg-[#f8fafc]"
                      />
                    </>
                  ) : (
                    <div className="rounded-lg border border-[#fecdd3] bg-[#fff1f2] p-4 text-xs text-[#be123c]">
                      Não foi possível carregar o preview do PDF.
                    </div>
                  )}
                </div>
              )}

              {/* ABA 3: SCORECARD */}
              {drawerTab === "scorecard" && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleSaveScorecard}
                    className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3.5"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                      Registrar Avaliação Estruturada
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: "Domínio Técnico", val: scTech, set: setScTech },
                        { label: "Comunicação", val: scComm, set: setScComm },
                        {
                          label: "Fit Cultural",
                          val: scCulture,
                          set: setScCulture,
                        },
                        {
                          label: "Exp. Distribuidora/Saúde",
                          val: scSegment,
                          set: setScSegment,
                        },
                      ].map((crit) => (
                        <div key={crit.label}>
                          <label className="form-label">
                            {crit.label} (1–5)
                          </label>
                          <select
                            value={crit.val}
                            onChange={(e) => crit.set(Number(e.target.value))}
                            className="form-input min-h-9 text-xs font-semibold"
                          >
                            {[5, 4, 3, 2, 1].map((n) => (
                              <option key={n} value={n}>
                                {n} / 5
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>

                    <div>
                      <label className="form-label">Parecer Final</label>
                      <select
                        value={scRec}
                        onChange={(e) =>
                          setScRec(e.target.value as ScorecardRecommendation)
                        }
                        className="form-input min-h-9 text-xs font-semibold"
                      >
                        <option value="strong_yes">
                          Forte Sim — Recomendo contratação
                        </option>
                        <option value="yes">Sim — Avançar etapa</option>
                        <option value="neutral">
                          Neutro — Avaliar com ressalvas
                        </option>
                        <option value="no">Não Recomenda</option>
                      </select>
                    </div>

                    <textarea
                      rows={2}
                      value={scSummary}
                      onChange={(e) => setScSummary(e.target.value)}
                      placeholder="Pontos fortes, pontos de atenção e justificativa..."
                      className="form-input min-h-[70px] py-2 text-xs"
                    />

                    <button
                      type="submit"
                      disabled={savingScorecard}
                      className="btn-primary text-xs"
                    >
                      {savingScorecard ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <ClipboardCheck className="h-4 w-4" />
                      )}
                      Salvar Scorecard
                    </button>
                  </form>

                  <div className="space-y-3">
                    {(selectedApp.scorecards || []).length === 0 ? (
                      <p className="text-center text-xs text-[#94a3b8]">
                        Nenhum scorecard registrado ainda.
                      </p>
                    ) : (
                      (selectedApp.scorecards || []).map((sc) => {
                        const rec = RECOMMENDATION_LABELS[sc.recommendation];
                        const avg = (
                          (sc.technical_score +
                            sc.communication_score +
                            sc.culture_score +
                            sc.segment_score) /
                          4
                        ).toFixed(1);
                        return (
                          <div
                            key={sc.id}
                            className="rounded-lg border border-[#e2e8f0] p-4 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-bold text-[#0f172a]">
                                  {sc.evaluator_name}
                                </p>
                                <p className="text-[11px] text-[#64748b]">
                                  {formatDateTimeBR(sc.created_at)} &bull; Média{" "}
                                  <strong className="font-mono text-[#2f3e68]">
                                    {avg}/5
                                  </strong>
                                </p>
                              </div>
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                                style={{
                                  backgroundColor: rec.bg,
                                  color: rec.fg,
                                }}
                              >
                                {rec.label}
                              </span>
                            </div>
                            <div className="mt-3 grid grid-cols-4 gap-2 text-center font-mono text-[11px]">
                              <div className="rounded bg-[#f8fafc] p-1.5">
                                Téc: <strong>{sc.technical_score}</strong>
                              </div>
                              <div className="rounded bg-[#f8fafc] p-1.5">
                                Com: <strong>{sc.communication_score}</strong>
                              </div>
                              <div className="rounded bg-[#f8fafc] p-1.5">
                                Cult: <strong>{sc.culture_score}</strong>
                              </div>
                              <div className="rounded bg-[#f8fafc] p-1.5">
                                Seg: <strong>{sc.segment_score}</strong>
                              </div>
                            </div>
                            {sc.summary && (
                              <p className="mt-2.5 text-[#334155]">
                                {sc.summary}
                              </p>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {/* ABA 4: AGENDA & NOTAS */}
              {drawerTab === "entrevistas" && (
                <div className="space-y-5">
                  <form
                    onSubmit={handleScheduleInterview}
                    className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                      Agendar Entrevista (gera convite .ics)
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="form-label">Entrevistador(a)</label>
                        <input
                          type="text"
                          required
                          value={ivInterviewer}
                          onChange={(e) => setIvInterviewer(e.target.value)}
                          placeholder="Ex.: Gestor de Logística"
                          className="form-input min-h-9 text-xs"
                        />
                      </div>
                      <div>
                        <label className="form-label">Data e Hora</label>
                        <input
                          type="datetime-local"
                          required
                          value={ivDateTime}
                          onChange={(e) => setIvDateTime(e.target.value)}
                          className="form-input min-h-9 text-xs"
                        />
                      </div>
                      <div>
                        <label className="form-label">Formato</label>
                        <select
                          value={ivFormat}
                          onChange={(e) =>
                            setIvFormat(e.target.value as InterviewFormat)
                          }
                          className="form-input min-h-9 text-xs"
                        >
                          <option value="online">Online (Meet/Teams)</option>
                          <option value="presencial">Presencial</option>
                          <option value="telefone">Telefone</option>
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Duração (min)</label>
                        <input
                          type="number"
                          min={15}
                          max={240}
                          value={ivDuration}
                          onChange={(e) => setIvDuration(e.target.value)}
                          className="form-input min-h-9 text-xs"
                        />
                      </div>
                    </div>
                    <input
                      type="text"
                      value={ivLocation}
                      onChange={(e) => setIvLocation(e.target.value)}
                      placeholder="Link da reunião ou endereço da unidade"
                      className="form-input min-h-9 text-xs"
                    />
                    <input
                      type="text"
                      value={ivNotes}
                      onChange={(e) => setIvNotes(e.target.value)}
                      placeholder="Pauta ou observações da entrevista (opcional)"
                      className="form-input min-h-9 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingInterview}
                      className="btn-primary text-xs"
                    >
                      {savingInterview ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CalendarPlus className="h-4 w-4" />
                      )}
                      Agendar Entrevista
                    </button>
                  </form>

                  {(selectedApp.interviews || []).length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                        Entrevistas Agendadas
                      </h3>
                      {(selectedApp.interviews || []).map((iv) => (
                        <div
                          key={iv.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#e2e8f0] p-3 text-xs"
                        >
                          <div>
                            <p className="font-bold text-[#0f172a]">
                              {iv.interviewer_name} ({iv.format})
                            </p>
                            <p className="font-mono text-[11px] text-[#2f3e68]">
                              {formatDateTimeBR(iv.scheduled_at)} &bull;{" "}
                              {iv.duration_minutes} min
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`status-badge ${
                                iv.status === "completed"
                                  ? "badge-success"
                                  : iv.status === "cancelled"
                                    ? "badge-danger"
                                    : "badge-info"
                              }`}
                            >
                              {iv.status === "completed"
                                ? "Concluída"
                                : iv.status === "cancelled"
                                  ? "Cancelada"
                                  : "Agendada"}
                            </span>
                            {iv.status === "scheduled" && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateInterviewStatus(
                                      iv.id,
                                      "completed"
                                    )
                                  }
                                  className="btn-secondary min-h-7 px-2 py-0.5 text-[11px]"
                                >
                                  Concluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateInterviewStatus(
                                      iv.id,
                                      "cancelled"
                                    )
                                  }
                                  className="btn-danger-outline px-2 py-0.5 text-[11px]"
                                >
                                  Cancelar
                                </button>
                              </>
                            )}
                            <a
                              href={`/api/admin/applications/${selectedApp.id}/interviews?interviewId=${iv.id}`}
                              className="btn-secondary min-h-7 px-2.5 py-0.5 text-[11px]"
                            >
                              <Download className="h-3 w-3" />
                              .ics
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  <div>
                    <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#2f3e68]">
                      Anotações Internas (RH)
                    </h3>
                    <form onSubmit={handleAddNote} className="flex gap-2">
                      <input
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="Registrar observação interna..."
                        className="form-input text-xs"
                      />
                      <button
                        type="submit"
                        disabled={savingNote || !noteInput.trim()}
                        className="btn-primary shrink-0 px-3"
                      >
                        {savingNote ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                      </button>
                    </form>
                    <div className="mt-3 space-y-2">
                      {(selectedApp.notes || []).map((note) => (
                        <div
                          key={note.id}
                          className="rounded-lg bg-[#f8fafc] p-3 text-xs"
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#64748b]">
                            <span className="font-semibold text-[#2f3e68]">
                              {note.author_name}
                            </span>
                            <span>{formatDateTimeBR(note.created_at)}</span>
                          </div>
                          <p className="mt-1 text-[#334155]">{note.content}</p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {(selectedApp.events || []).length > 0 && (
                    <div>
                      <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#64748b]">
                        Histórico de Eventos
                      </h3>
                      <ul className="space-y-1.5 text-[11px] text-[#64748b]">
                        {(selectedApp.events || []).map((ev) => (
                          <li
                            key={ev.id}
                            className="flex items-center justify-between gap-2"
                          >
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3 w-3 text-[#94a3b8]" />
                              <strong>{ev.actor_name}</strong> &rarr;{" "}
                              {ev.to_stage
                                ? STAGE_MAP[ev.to_stage]?.label || ev.to_stage
                                : ev.event_type}
                            </span>
                            <span className="font-mono">
                              {formatDateTimeBR(ev.created_at)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* ABA 5: PROPOSTA DIGITAL & DECISÃO FINAL (APROVAÇÃO OU REPROVAÇÃO HUMANIZADA) */}
              {drawerTab === "decisao" && (
                <div className="space-y-6">
                  {/* Status atual da Proposta Digital (se já emitida) */}
                  {selectedApp.offer && offerPublicUrl && (
                    <div
                      className={`rounded-xl border p-4 space-y-3 ${
                        selectedApp.offer.status === "accepted"
                          ? "border-[#a7f3d0] bg-[#ecfdf5]"
                          : selectedApp.offer.status === "declined"
                            ? "border-[#fecdd3] bg-[#fff1f2]"
                            : selectedApp.offer.status === "expired"
                              ? "border-[#cbd5e1] bg-[#f8fafc]"
                              : "border-[#bae6fd] bg-[#f0f9ff]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p
                            className={`text-xs font-bold uppercase tracking-wider ${
                              selectedApp.offer.status === "accepted"
                                ? "text-[#047857]"
                                : selectedApp.offer.status === "declined"
                                  ? "text-[#be123c]"
                                  : selectedApp.offer.status === "expired"
                                    ? "text-[#475569]"
                                    : "text-[#0369a1]"
                            }`}
                          >
                            {selectedApp.offer.status === "accepted"
                              ? "Carta Proposta Aceita"
                              : selectedApp.offer.status === "declined"
                                ? "Carta Proposta Recusada"
                                : selectedApp.offer.status === "expired"
                                  ? "Carta Proposta Expirada"
                                  : "Carta Proposta Digital Ativa"}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-[#0f172a]">
                            {formatCurrencyBRL(selectedApp.offer.salary_amount, {
                              showCents: true,
                            })}{" "}
                            ({EMPLOYMENT_TYPE_LABELS[selectedApp.offer.employment_type]}) &bull;
                            Início {formatDateBR(selectedApp.offer.start_date)}
                          </p>
                        </div>
                        <span
                          className={`status-badge ${
                            selectedApp.offer.status === "accepted"
                              ? "badge-success"
                              : selectedApp.offer.status === "declined"
                                ? "badge-danger"
                                : selectedApp.offer.status === "expired"
                                  ? "badge-neutral"
                                  : "badge-info"
                          }`}
                        >
                          {selectedApp.offer.status === "accepted"
                            ? "Aceita pelo Candidato"
                            : selectedApp.offer.status === "declined"
                              ? "Recusada"
                              : selectedApp.offer.status === "expired"
                                ? "Expirada"
                                : "Aguardando Aceite"}
                        </span>
                      </div>

                      {selectedApp.offer.candidate_response_notes && (
                        <div className="rounded-lg border border-[#e2e8f0] bg-white px-3 py-2 text-xs text-[#334155]">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
                            Observação registrada pelo candidato
                          </p>
                          <p className="mt-1 whitespace-pre-line">
                            {selectedApp.offer.candidate_response_notes}
                          </p>
                        </div>
                      )}

                      {/* Progresso do Checklist Pré-Admissional */}
                      <div className="rounded-lg bg-white/80 p-3 text-xs">
                        <div className="flex items-center justify-between font-semibold text-[#065f46]">
                          <span>Checklist Pré-Admissional do Candidato</span>
                          <span className="font-mono">
                            {
                              (selectedApp.offer.onboarding_checklist || []).filter(
                                (i) => i.done
                              ).length
                            }
                            /
                            {
                              (selectedApp.offer.onboarding_checklist || [])
                                .length
                            }{" "}
                            documentos prontos
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(offerPublicUrl);
                            setCopiedOfferLink(true);
                            setTimeout(() => setCopiedOfferLink(false), 1800);
                          }}
                          className="btn-secondary min-h-8 px-3 py-1.5 text-xs"
                        >
                          {copiedOfferLink ? (
                            <Check className="h-3.5 w-3.5 text-[#059669]" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedOfferLink ? "Link Copiado!" : "Copiar Link da Proposta"}
                        </button>
                        <a
                          href={offerPublicUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary min-h-8 !bg-[#059669] hover:!bg-[#047857] px-3 py-1.5 text-xs"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          Visualizar Carta Proposta
                        </a>
                      </div>
                    </div>
                  )}

                  {/* BLOCO A: APROVAR & EMITIR CARTA PROPOSTA DIGITAL */}
                  <form
                    onSubmit={handleCreateOffer}
                    className="rounded-xl border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3.5"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#047857]">
                      <FileCheck2 className="h-4 w-4" />
                      1. Aprovar Candidato &amp; Emitir Carta Proposta Digital
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div>
                        <label className="form-label">Remuneração (R$)</label>
                        <input
                          type="number"
                          required
                          min={100}
                          step="50"
                          value={offerSalary}
                          onChange={(e) => setOfferSalary(e.target.value)}
                          className="form-input min-h-9 text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="form-label">Regime</label>
                        <select
                          value={offerType}
                          onChange={(e) =>
                            setOfferType(e.target.value as EmploymentType)
                          }
                          className="form-input min-h-9 text-xs"
                        >
                          {(
                            Object.keys(
                              EMPLOYMENT_TYPE_LABELS
                            ) as EmploymentType[]
                          ).map((k) => (
                            <option key={k} value={k}>
                              {EMPLOYMENT_TYPE_LABELS[k]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="form-label">Início Previsto</label>
                        <input
                          type="date"
                          required
                          value={offerStartDate}
                          onChange={(e) => setOfferStartDate(e.target.value)}
                          className="form-input min-h-9 text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="form-label">Jornada / Escala</label>
                      <input
                        type="text"
                        required
                        value={offerSchedule}
                        onChange={(e) => setOfferSchedule(e.target.value)}
                        className="form-input min-h-9 text-xs"
                      />
                    </div>

                    <div>
                      <label className="form-label">Pacote de Benefícios</label>
                      <textarea
                        rows={3}
                        required
                        value={offerBenefits}
                        onChange={(e) => setOfferBenefits(e.target.value)}
                        className="form-input min-h-[76px] py-2 text-xs"
                      />
                    </div>

                    <div>
                      <label className="form-label">
                        Mensagem de Boas-vindas
                      </label>
                      <textarea
                        rows={2}
                        value={offerWelcome}
                        onChange={(e) => setOfferWelcome(e.target.value)}
                        className="form-input min-h-[64px] py-2 text-xs"
                      />
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
                      <input
                        type="checkbox"
                        checked={offerSendEmail}
                        onChange={(e) => setOfferSendEmail(e.target.checked)}
                        className="h-4 w-4 rounded border-[#cbd5e1] text-[#059669]"
                      />
                      Enviar link da Carta Proposta por E-mail automaticamente
                    </label>

                    <div>
                      <button
                        type="submit"
                        disabled={savingOffer}
                        className="btn-primary !bg-[#059669] hover:!bg-[#047857] text-xs"
                      >
                        {savingOffer ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FileCheck2 className="h-4 w-4" />
                        )}
                        {selectedApp.offer
                          ? "Atualizar & Reenviar Carta Proposta"
                          : "Emitir Carta Proposta Oficial"}
                      </button>
                    </div>
                  </form>

                  {/* BLOCO B: ENCERRAMENTO / REPROVAÇÃO COM FEEDBACK */}
                  <form
                    onSubmit={handleFinalizeRejection}
                    className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-3.5"
                  >
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#be123c]">
                      <HeartHandshake className="h-4 w-4" />
                      2. Encerrar candidatura com retorno ao candidato
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="form-label">Destino no Funil</label>
                        <select
                          value={rejTargetStage}
                          onChange={(e) =>
                            setRejTargetStage(
                              e.target.value as "reprovado" | "banco_talentos"
                            )
                          }
                          className="form-input min-h-9 text-xs font-semibold"
                        >
                          <option value="reprovado">
                            Reprovado / Encerrado nesta vaga
                          </option>
                          <option value="banco_talentos">
                            Mover para Banco de Talentos
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="form-label">
                          Motivo Estruturado (Interno RH)
                        </label>
                        <select
                          value={rejReason}
                          onChange={(e) => setRejReason(e.target.value)}
                          className="form-input min-h-9 text-xs"
                        >
                          {REJECTION_REASONS.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="form-label">
                        Mensagem de Feedback Construtivo (visível ao candidato
                        em /acompanhar)
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={rejFeedback}
                        onChange={(e) => setRejFeedback(e.target.value)}
                        className="form-input min-h-[96px] py-2 text-xs"
                      />
                    </div>

                    <div className="flex flex-col gap-2">
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={rejKeepPool}
                          onChange={(e) => setRejKeepPool(e.target.checked)}
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
                        />
                        Manter currículo ativo no Banco de Talentos prioritário
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#334155]">
                        <input
                          type="checkbox"
                          checked={rejSendEmail}
                          onChange={(e) => setRejSendEmail(e.target.checked)}
                          className="h-4 w-4 rounded border-[#cbd5e1] text-[#2f3e68]"
                        />
                        Enviar e-mail de retorno ao candidato agora
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={savingRejection}
                      className="btn-danger-outline px-4 py-2 text-xs"
                    >
                      {savingRejection ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <HeartHandshake className="h-4 w-4" />
                      )}
                      Finalizar Candidatura com Feedback
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}

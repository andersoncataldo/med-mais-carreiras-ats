export type StaffRole = "admin" | "recruiter";

export type JobStatus = "draft" | "published" | "paused" | "closed";

export type EmploymentType =
  | "clt"
  | "pj"
  | "rca"
  | "estagio"
  | "jovem_aprendiz"
  | "temporario";

export type WorkModel = "presencial" | "hibrido" | "remoto";

export type ApplicationStage =
  | "inscrito"
  | "triagem"
  | "entrevista_rh"
  | "entrevista_gestor"
  | "proposta"
  | "contratado"
  | "banco_talentos"
  | "reprovado";

export type ScorecardRecommendation = "strong_yes" | "yes" | "neutral" | "no";

export type InterviewFormat = "online" | "presencial" | "telefone";
export type InterviewStatus = "scheduled" | "completed" | "cancelled";

export interface StageMeta {
  id: ApplicationStage;
  label: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  badgeBg: string;
  badgeFg: string;
  isTerminal?: boolean;
}

export const PIPELINE_STAGES: StageMeta[] = [
  {
    id: "inscrito",
    label: "Inscrito",
    shortLabel: "Inscrito",
    description: "Candidatura recebida e aguardando análise inicial.",
    accentHex: "#0284c7",
    badgeBg: "#f0f9ff",
    badgeFg: "#0369a1",
  },
  {
    id: "triagem",
    label: "Triagem",
    shortLabel: "Triagem",
    description: "Perfil e currículo em análise pela equipe de RH.",
    accentHex: "#2f3e68",
    badgeBg: "#eef2ff",
    badgeFg: "#2f3e68",
  },
  {
    id: "entrevista_rh",
    label: "Entrevista RH",
    shortLabel: "Entrev. RH",
    description: "Conversa inicial de alinhamento cultural e requisitos.",
    accentHex: "#7c3aed",
    badgeBg: "#f5f3ff",
    badgeFg: "#6d28d9",
  },
  {
    id: "entrevista_gestor",
    label: "Entrevista Gestor",
    shortLabel: "Entrev. Gestor",
    description: "Entrevista técnica/comportamental com a liderança da área.",
    accentHex: "#d97706",
    badgeBg: "#fffbeb",
    badgeFg: "#b45309",
  },
  {
    id: "proposta",
    label: "Proposta",
    shortLabel: "Proposta",
    description: "Proposta enviada e em etapa de alinhamento final.",
    accentHex: "#059669",
    badgeBg: "#ecfdf5",
    badgeFg: "#047857",
  },
  {
    id: "contratado",
    label: "Contratado",
    shortLabel: "Contratado",
    description: "Candidato aprovado e selecionado para contratação.",
    accentHex: "#047857",
    badgeBg: "#d1fae5",
    badgeFg: "#065f46",
    isTerminal: true,
  },
  {
    id: "banco_talentos",
    label: "Banco de Talentos",
    shortLabel: "Banco Talentos",
    description: "Perfil mantido em nosso banco para futuras oportunidades.",
    accentHex: "#475569",
    badgeBg: "#f1f5f9",
    badgeFg: "#334155",
    isTerminal: true,
  },
  {
    id: "reprovado",
    label: "Reprovado",
    shortLabel: "Encerrado",
    description: "Processo encerrado para esta oportunidade.",
    accentHex: "#e11d48",
    badgeBg: "#fff1f2",
    badgeFg: "#be123c",
    isTerminal: true,
  },
];

export const STAGE_MAP: Record<ApplicationStage, StageMeta> = PIPELINE_STAGES.reduce(
  (acc, stage) => {
    acc[stage.id] = stage;
    return acc;
  },
  {} as Record<ApplicationStage, StageMeta>
);

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  clt: "CLT",
  pj: "PJ",
  rca: "RCA (Representante)",
  estagio: "Estágio",
  jovem_aprendiz: "Jovem Aprendiz",
  temporario: "Temporário",
};

export const WORK_MODEL_LABELS: Record<WorkModel, string> = {
  presencial: "Presencial",
  hibrido: "Híbrido",
  remoto: "Remoto",
};

export const JOB_STATUS_LABELS: Record<
  JobStatus,
  { label: string; bg: string; fg: string }
> = {
  draft: { label: "Rascunho", bg: "#f1f5f9", fg: "#475569" },
  published: { label: "Publicada", bg: "#ecfdf5", fg: "#047857" },
  paused: { label: "Pausada", bg: "#fffbeb", fg: "#b45309" },
  closed: { label: "Encerrada", bg: "#fff1f2", fg: "#be123c" },
};

export const RECOMMENDATION_LABELS: Record<
  ScorecardRecommendation,
  { label: string; bg: string; fg: string }
> = {
  strong_yes: { label: "Forte Sim", bg: "#d1fae5", fg: "#065f46" },
  yes: { label: "Sim", bg: "#ecfdf5", fg: "#047857" },
  neutral: { label: "Neutro", bg: "#fffbeb", fg: "#b45309" },
  no: { label: "Não Recomenda", bg: "#fff1f2", fg: "#be123c" },
};

export const REJECTION_REASONS: { id: string; label: string }[] = [
  { id: "requisito_tecnico", label: "Requisitos técnicos não atendidos no momento" },
  { id: "experiencia_segmento", label: "Outro perfil com maior vivência específica na função" },
  { id: "pretensao_salarial", label: "Pretensão salarial acima da faixa aprovada" },
  { id: "disponibilidade_modelo", label: "Indisponibilidade para modelo presencial / horário" },
  { id: "vaga_preenchida", label: "Posição preenchida por outro candidato finalista" },
  { id: "desistencia_candidato", label: "Declínio ou desistência do candidato" },
];

export interface OnboardingItem {
  id: string;
  label: string;
  done: boolean;
}

export interface JobOffer {
  id: string;
  token: string;
  application_id: string;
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
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order?: number;
  jobs_count?: number;
}

export interface JobQuestion {
  id: string;
  job_id: string;
  question_text: string;
  question_type: "text" | "yes_no" | "select";
  options: string[] | null;
  is_required: boolean;
  is_knockout: boolean;
  expected_answer: string | null;
  sort_order: number;
}

export interface Job {
  id: string;
  slug: string;
  title: string;
  department_id: string;
  department?: Department | null;
  location_city: string;
  location_state: string;
  work_model: WorkModel;
  employment_type: EmploymentType;
  vacancies_count: number;
  salary_min: number | null;
  salary_max: number | null;
  show_salary: boolean;
  is_pcd_affirmative: boolean;
  is_talent_pool?: boolean;
  summary: string;
  description: string;
  requirements: string;
  differentials: string | null;
  benefits: string | null;
  status: JobStatus;
  published_at: string | null;
  closes_at: string | null;
  created_at: string;
  updated_at: string;
  questions?: JobQuestion[];
  applications_count?: number;
}

export interface Candidate {
  id: string;
  auth_user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  linkedin_url: string | null;
  portfolio_url: string | null;
  professional_summary: string | null;
  is_pcd: boolean;
  resume_path: string | null;
  resume_filename: string | null;
  lgpd_consent_at: string;
  lgpd_retention_until: string;
  extracted_skills?: string[];
  created_at: string;
  updated_at: string;
}

export interface ApplicationNote {
  id: string;
  application_id: string;
  author_id: string | null;
  author_name: string;
  content: string;
  created_at: string;
}

export interface ApplicationEvent {
  id: string;
  application_id: string;
  actor_name: string;
  event_type: string;
  from_stage: ApplicationStage | null;
  to_stage: ApplicationStage | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface ApplicationScorecard {
  id: string;
  application_id: string;
  evaluator_id: string | null;
  evaluator_name: string;
  technical_score: number;
  communication_score: number;
  culture_score: number;
  segment_score: number;
  recommendation: ScorecardRecommendation;
  summary: string | null;
  created_at: string;
}

export interface Interview {
  id: string;
  application_id: string;
  interviewer_name: string;
  scheduled_at: string;
  duration_minutes: number;
  format: InterviewFormat;
  location_or_link: string | null;
  notes: string | null;
  status: InterviewStatus;
  created_at: string;
}

export interface Application {
  id: string;
  protocol: string;
  job_id: string;
  candidate_id: string;
  stage: ApplicationStage;
  rating: number | null;
  answers: Record<string, string>;
  resume_path: string | null;
  resume_filename: string | null;
  source: string;
  utm_source?: string;
  utm_medium?: string | null;
  utm_campaign?: string | null;
  screening_score?: number | null;
  knockout_passed?: boolean;
  hired_at?: string | null;
  rejection_reason?: string | null;
  candidate_feedback?: string | null;
  keep_in_talent_pool?: boolean;
  closed_at?: string | null;
  stage_entered_at?: string | null;
  ai_affinity_score?: number | null;
  ai_analysis?: {
    mode: "gemini_llm" | "hybrid_rag_local";
    model: string;
    affinityScore: number;
    summary: string;
    matchedSkills: string[];
    matchedRequirements: string[];
    gaps: string[];
    suggestedQuestions: string[];
    citations: Array<{ source: string; excerpt: string }>;
    generatedAt: string;
    governanceNote: string;
  } | null;
  ai_analyzed_at?: string | null;
  created_at: string;
  updated_at: string;
  job?: Pick<Job, "id" | "title" | "slug" | "location_city" | "location_state"> & {
    department?: Pick<Department, "id" | "name"> | null;
  };
  candidate?: Candidate;
  notes?: ApplicationNote[];
  events?: ApplicationEvent[];
  scorecards?: ApplicationScorecard[];
  interviews?: Interview[];
  offer?: JobOffer | null;
}

export interface StaffProfile {
  id: string;
  full_name: string;
  email: string;
  role: StaffRole;
  is_active: boolean;
  created_at?: string;
}

export interface LgpdRequest {
  id: string;
  candidate_email: string;
  request_type: "export" | "deletion";
  status: "pending" | "completed" | "rejected";
  notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_name: string;
  actor_email: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface WhatsAppTemplate {
  id: string;
  label: string;
  stage: string;
  body: string;
}

export interface CompanySettings {
  id: number;
  company_name: string;
  legal_name: string;
  eyebrow: string;
  group_name: string;
  cnpj: string;
  primary_city: string;
  privacy_email: string;
  hero_title: string;
  hero_subtitle: string;
  default_benefits: string;
  whatsapp_templates: WhatsAppTemplate[];
}

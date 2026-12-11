-- =============================================================================
-- Med Mais Saúde — Plataforma de Vagas & ATS (Schema Inicial + RLS + Storage)
-- =============================================================================

-- 1. Schema privado para funções auxiliares internas (não exposto na Data API)
create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- Helper de autorização baseado exclusivamente em app_metadata (nunca user_metadata!)
create or replace function private.jwt_role()
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select auth.jwt() -> 'app_metadata' ->> 'role'),
    ''
  );
$$;

create or replace function private.is_staff()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select private.jwt_role()) in ('admin', 'recruiter');
$$;

create or replace function private.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select (select private.jwt_role()) = 'admin';
$$;

-- Trigger helper para updated_at
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- 2. Tabelas principais
-- =============================================================================

-- Perfis de usuários (Admin, Recrutador e futuro Candidato autenticado)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null default 'candidate' check (role in ('admin', 'recruiter', 'candidate')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Áreas / Departamentos da empresa
create table if not exists public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Vagas
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  department_id uuid not null references public.departments(id) on delete restrict,
  location_city text not null,
  location_state text not null,
  work_model text not null default 'presencial'
    check (work_model in ('presencial', 'hibrido', 'remoto')),
  employment_type text not null default 'clt'
    check (employment_type in ('clt', 'pj', 'rca', 'estagio', 'jovem_aprendiz', 'temporario')),
  vacancies_count integer not null default 1 check (vacancies_count > 0),
  salary_min numeric(12, 2),
  salary_max numeric(12, 2),
  show_salary boolean not null default false,
  is_pcd_affirmative boolean not null default false,
  summary text not null,
  description text not null,
  requirements text not null,
  differentials text,
  benefits text,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'paused', 'closed')),
  published_at timestamptz,
  closes_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger jobs_set_updated_at
  before update on public.jobs
  for each row execute function public.set_updated_at();

-- Perguntas de triagem / knockout por vaga
create table if not exists public.job_questions (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs(id) on delete cascade,
  question_text text not null,
  question_type text not null default 'text'
    check (question_type in ('text', 'yes_no', 'select')),
  options jsonb,
  is_required boolean not null default true,
  is_knockout boolean not null default false,
  expected_answer text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Candidatos (Banco de Talentos — já preparado para login futuro via auth_user_id)
create table if not exists public.candidates (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  full_name text not null,
  email text not null unique,
  phone text not null,
  city text not null,
  state text not null,
  linkedin_url text,
  portfolio_url text,
  professional_summary text,
  is_pcd boolean not null default false,
  resume_path text,
  resume_filename text,
  lgpd_consent_at timestamptz not null default now(),
  lgpd_consent_version text not null default '1.0',
  lgpd_retention_until timestamptz not null default (now() + interval '12 months'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger candidates_set_updated_at
  before update on public.candidates
  for each row execute function public.set_updated_at();

-- Candidaturas (Kanban / Funil de Recrutamento)
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  protocol text not null unique,
  job_id uuid not null references public.jobs(id) on delete cascade,
  candidate_id uuid not null references public.candidates(id) on delete cascade,
  stage text not null default 'inscrito'
    check (stage in (
      'inscrito',
      'triagem',
      'entrevista_rh',
      'entrevista_gestor',
      'proposta',
      'contratado',
      'banco_talentos',
      'reprovado'
    )),
  rating smallint check (rating between 1 and 5),
  answers jsonb not null default '{}'::jsonb,
  resume_path text,
  resume_filename text,
  source text not null default 'portal',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_job_candidate_unique unique (job_id, candidate_id)
);

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- Anotações internas do RH sobre uma candidatura
create table if not exists public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_name text not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- Histórico / auditoria de movimentações da candidatura
create table if not exists public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  event_type text not null,
  from_stage text,
  to_stage text,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- Solicitações LGPD (exclusão / portabilidade de dados do titular)
create table if not exists public.lgpd_requests (
  id uuid primary key default gen_random_uuid(),
  candidate_email text not null,
  request_type text not null check (request_type in ('export', 'deletion')),
  status text not null default 'pending' check (status in ('pending', 'completed', 'rejected')),
  notes text,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- =============================================================================
-- 3. Índices de performance (chaves estrangeiras, filtros e predicados RLS)
-- =============================================================================

create index if not exists jobs_department_id_idx on public.jobs (department_id);
create index if not exists jobs_status_published_idx on public.jobs (status, published_at desc);
create index if not exists job_questions_job_id_idx on public.job_questions (job_id, sort_order);

create index if not exists candidates_auth_user_id_idx on public.candidates (auth_user_id);
create index if not exists candidates_email_lower_idx on public.candidates (lower(email));
create index if not exists candidates_city_state_idx on public.candidates (state, city);

create index if not exists applications_job_stage_idx on public.applications (job_id, stage, created_at desc);
create index if not exists applications_candidate_id_idx on public.applications (candidate_id);
create index if not exists applications_stage_idx on public.applications (stage);

create index if not exists application_notes_app_id_idx on public.application_notes (application_id, created_at desc);
create index if not exists application_events_app_id_idx on public.application_events (application_id, created_at desc);
create index if not exists lgpd_requests_status_idx on public.lgpd_requests (status, created_at desc);

-- =============================================================================
-- 4. Row Level Security (RLS) em TODAS as tabelas do schema public
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.departments enable row level security;
alter table public.jobs enable row level security;
alter table public.job_questions enable row level security;
alter table public.candidates enable row level security;
alter table public.applications enable row level security;
alter table public.application_notes enable row level security;
alter table public.application_events enable row level security;
alter table public.lgpd_requests enable row level security;

-- profiles
create policy "profiles_select_self_or_staff"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or (select private.is_staff()));

create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- departments
create policy "departments_select_public_active"
  on public.departments for select
  to anon, authenticated
  using (is_active = true or (select private.is_staff()));

create policy "departments_insert_admin"
  on public.departments for insert
  to authenticated
  with check ((select private.is_admin()));

create policy "departments_update_admin"
  on public.departments for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy "departments_delete_admin"
  on public.departments for delete
  to authenticated
  using ((select private.is_admin()));

-- jobs
create policy "jobs_select_published_or_staff"
  on public.jobs for select
  to anon, authenticated
  using (status = 'published' or (select private.is_staff()));

create policy "jobs_insert_staff"
  on public.jobs for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "jobs_update_staff"
  on public.jobs for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "jobs_delete_admin"
  on public.jobs for delete
  to authenticated
  using ((select private.is_admin()));

-- job_questions
create policy "job_questions_select_published_or_staff"
  on public.job_questions for select
  to anon, authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.jobs j
      where j.id = job_id and j.status = 'published'
    )
  );

create policy "job_questions_insert_staff"
  on public.job_questions for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "job_questions_update_staff"
  on public.job_questions for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "job_questions_delete_staff"
  on public.job_questions for delete
  to authenticated
  using ((select private.is_staff()));

-- candidates (PII protegido: apenas staff ou o próprio candidato autenticado)
create policy "candidates_select_staff_or_owner"
  on public.candidates for select
  to authenticated
  using ((select private.is_staff()) or (select auth.uid()) = auth_user_id);

create policy "candidates_insert_staff_or_owner"
  on public.candidates for insert
  to authenticated
  with check ((select private.is_staff()) or (select auth.uid()) = auth_user_id);

create policy "candidates_update_staff_or_owner"
  on public.candidates for update
  to authenticated
  using ((select private.is_staff()) or (select auth.uid()) = auth_user_id)
  with check ((select private.is_staff()) or (select auth.uid()) = auth_user_id);

create policy "candidates_delete_admin"
  on public.candidates for delete
  to authenticated
  using ((select private.is_admin()));

-- applications
create policy "applications_select_staff_or_owner"
  on public.applications for select
  to authenticated
  using (
    (select private.is_staff())
    or exists (
      select 1 from public.candidates c
      where c.id = candidate_id and c.auth_user_id = (select auth.uid())
    )
  );

create policy "applications_insert_staff"
  on public.applications for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "applications_update_staff"
  on public.applications for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "applications_delete_admin"
  on public.applications for delete
  to authenticated
  using ((select private.is_admin()));

-- application_notes (100% interno do RH)
create policy "application_notes_select_staff"
  on public.application_notes for select
  to authenticated
  using ((select private.is_staff()));

create policy "application_notes_insert_staff"
  on public.application_notes for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "application_notes_delete_staff"
  on public.application_notes for delete
  to authenticated
  using ((select private.is_staff()));

-- application_events
create policy "application_events_select_staff"
  on public.application_events for select
  to authenticated
  using ((select private.is_staff()));

create policy "application_events_insert_staff"
  on public.application_events for insert
  to authenticated
  with check ((select private.is_staff()));

-- lgpd_requests
create policy "lgpd_requests_select_staff"
  on public.lgpd_requests for select
  to authenticated
  using ((select private.is_staff()));

create policy "lgpd_requests_update_staff"
  on public.lgpd_requests for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

-- =============================================================================
-- 5. Storage Privado para Currículos (bucket `resumes`)
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880, -- 5 MB
  array['application/pdf']
)
on conflict (id) do nothing;

-- Apenas equipe de RH (staff) acessa diretamente o bucket privado `resumes`
-- Candidatos públicos enviam via API server-side validada (/api/public/applications).
create policy "resumes_staff_select"
  on storage.objects for select
  to authenticated
  using (bucket_id = 'resumes' and (select private.is_staff()));

create policy "resumes_staff_insert"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'resumes' and (select private.is_staff()));

create policy "resumes_staff_update"
  on storage.objects for update
  to authenticated
  using (bucket_id = 'resumes' and (select private.is_staff()))
  with check (bucket_id = 'resumes' and (select private.is_staff()));

create policy "resumes_staff_delete"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'resumes' and (select private.is_staff()));

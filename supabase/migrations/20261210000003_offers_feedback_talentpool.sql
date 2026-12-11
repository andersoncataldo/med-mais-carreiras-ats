-- =============================================================================
-- Med Mais Saúde ATS — Migration v3: Carta Proposta Digital, Onboarding
-- Pré-Admissional, Feedback Humanizado de Encerramento e Banco Espontâneo
-- =============================================================================

-- 1. Campos de encerramento estruturado e feedback visível ao candidato em `applications`
alter table public.applications
  add column if not exists rejection_reason text,
  add column if not exists candidate_feedback text,
  add column if not exists keep_in_talent_pool boolean not null default true,
  add column if not exists closed_at timestamptz;

create index if not exists applications_rejection_reason_idx
  on public.applications (rejection_reason)
  where rejection_reason is not null;

-- 2. Flag opcional em `jobs` para identificar o Banco de Talentos Geral (inscrição espontânea)
alter table public.jobs
  add column if not exists is_talent_pool boolean not null default false;

-- 3. Tabela de Cartas Proposta Digitais + Checklist Pré-Admissional (`job_offers`)
create table if not exists public.job_offers (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  application_id uuid not null unique references public.applications(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  salary_amount numeric(12, 2) not null check (salary_amount > 0),
  employment_type text not null default 'clt'
    check (employment_type in ('clt', 'pj', 'rca', 'estagio', 'jovem_aprendiz', 'temporario')),
  work_schedule text not null default 'Segunda a Sexta, horário comercial',
  start_date date not null,
  benefits_summary text not null,
  welcome_message text,
  expires_at timestamptz not null default (now() + interval '7 days'),
  status text not null default 'sent'
    check (status in ('sent', 'accepted', 'declined', 'expired')),
  candidate_response_notes text,
  onboarding_checklist jsonb not null default '[
    {"id":"rg_cpf","label":"Documento de Identidade (RG ou CNH) e CPF","done":false},
    {"id":"ctps","label":"Carteira de Trabalho Digital (CTPS)","done":false},
    {"id":"endereco","label":"Comprovante de Endereço atualizado","done":false},
    {"id":"pis","label":"Número do PIS / NIS","done":false},
    {"id":"escolaridade","label":"Comprovante de Escolaridade / Certificados","done":false},
    {"id":"dados_bancarios","label":"Dados Bancários para folha de pagamento","done":false},
    {"id":"aso","label":"Agendamento do Exame Admissional (ASO)","done":false}
  ]'::jsonb,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger job_offers_set_updated_at
  before update on public.job_offers
  for each row execute function public.set_updated_at();

create index if not exists job_offers_app_id_idx on public.job_offers (application_id);
create index if not exists job_offers_status_idx on public.job_offers (status);

-- RLS em `job_offers` (acesso direto apenas para Staff RH; candidato acessa via endpoint público validado por token)
alter table public.job_offers enable row level security;

create policy "job_offers_select_staff"
  on public.job_offers for select
  to authenticated
  using ((select private.is_staff()));

create policy "job_offers_insert_staff"
  on public.job_offers for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "job_offers_update_staff"
  on public.job_offers for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "job_offers_delete_admin"
  on public.job_offers for delete
  to authenticated
  using ((select private.is_admin()));

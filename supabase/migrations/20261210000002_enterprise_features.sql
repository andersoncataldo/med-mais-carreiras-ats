-- =============================================================================
-- Med Mais Saúde ATS — Migration v2: Recursos Enterprise SaaS
-- (Scorecard estruturado, Entrevistas, Auditoria, Configurações White-Label,
--  Rastreamento UTM e Score Automático de Triagem/Knockout)
-- =============================================================================

-- 1. Colunas extras em `applications` para UTM e Score Automático de Triagem
alter table public.applications
  add column if not exists utm_source text not null default 'portal',
  add column if not exists utm_medium text,
  add column if not exists utm_campaign text,
  add column if not exists screening_score smallint check (screening_score between 0 and 100),
  add column if not exists knockout_passed boolean not null default true,
  add column if not exists hired_at timestamptz;

create index if not exists applications_utm_source_idx on public.applications (utm_source);
create index if not exists applications_knockout_idx on public.applications (job_id, knockout_passed);

-- 2. Scorecards estruturados de entrevista (avaliação por critérios)
create table if not exists public.application_scorecards (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  evaluator_id uuid references auth.users(id) on delete set null,
  evaluator_name text not null,
  technical_score smallint not null check (technical_score between 1 and 5),
  communication_score smallint not null check (communication_score between 1 and 5),
  culture_score smallint not null check (culture_score between 1 and 5),
  segment_score smallint not null check (segment_score between 1 and 5),
  recommendation text not null check (recommendation in ('strong_yes', 'yes', 'neutral', 'no')),
  summary text,
  created_at timestamptz not null default now()
);

create index if not exists application_scorecards_app_id_idx
  on public.application_scorecards (application_id, created_at desc);

-- 3. Agendamento de entrevistas (com geração de convite .ics)
create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  scheduled_by uuid references auth.users(id) on delete set null,
  interviewer_name text not null,
  scheduled_at timestamptz not null,
  duration_minutes integer not null default 45 check (duration_minutes between 15 and 240),
  format text not null default 'online' check (format in ('online', 'presencial', 'telefone')),
  location_or_link text,
  notes text,
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger interviews_set_updated_at
  before update on public.interviews
  for each row execute function public.set_updated_at();

create index if not exists interviews_app_id_idx on public.interviews (application_id, scheduled_at desc);
create index if not exists interviews_scheduled_at_idx on public.interviews (scheduled_at);

-- 4. Log de Auditoria Corporativo (quem fez o quê, quando)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  actor_email text,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index if not exists audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- 5. Configurações White-Label da Empresa (editáveis pelo Admin)
create table if not exists public.company_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'Med Mais Saúde',
  legal_name text not null default 'Med Mais Saúde Ltda',
  eyebrow text not null default 'DISTRIBUIDORA MAIS SAÚDE',
  group_name text not null default 'Grupo Mais',
  cnpj text not null default '29.011.429/0001-66',
  primary_city text not null default 'Goiânia - GO',
  privacy_email text not null default 'lgpd@dmmsaude.com.br',
  hero_title text not null default 'Construa sua carreira na Med Mais Saúde',
  hero_subtitle text not null default 'Conectamos saúde, logística e excelência comercial todos os dias. Confira nossas oportunidades abertas e envie sua candidatura em poucos minutos — sem cadastros burocráticos.',
  default_benefits text not null default E'- Vale-alimentação / refeição\n- Plano de saúde e odontológico\n- Vale-transporte ou auxílio combustível\n- Ambiente colaborativo e plano de carreira',
  whatsapp_templates jsonb not null default '[
    {"id":"convite_rh","label":"Convite Entrevista RH","stage":"entrevista_rh","body":"Olá {{nome}}, tudo bem? Aqui é da equipe de RH da {{empresa}}. Analisamos sua candidatura para a vaga {{vaga}} ({{protocolo}}) e gostaríamos de agendar uma conversa inicial. Qual melhor dia e horário para você?"},
    {"id":"convite_gestor","label":"Convite Entrevista Gestor","stage":"entrevista_gestor","body":"Olá {{nome}}! Ótima notícia: você avançou no processo seletivo para {{vaga}} na {{empresa}}. Vamos agendar sua entrevista com a liderança da área?"},
    {"id":"proposta","label":"Alinhamento de Proposta","stage":"proposta","body":"Olá {{nome}}! Gostaríamos de conversar sobre a etapa final e proposta para a vaga de {{vaga}} na {{empresa}}. Podemos falar hoje?"},
    {"id":"retorno","label":"Feedback Humanizado","stage":"reprovado","body":"Olá {{nome}}, agradecemos muito sua participação no processo para {{vaga}} na {{empresa}}. Neste momento seguiremos com outro perfil, mas mantemos seu currículo em nosso Banco de Talentos para futuras oportunidades."}
  ]'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger company_settings_set_updated_at
  before update on public.company_settings
  for each row execute function public.set_updated_at();

insert into public.company_settings (id) values (1) on conflict (id) do nothing;

-- =============================================================================
-- 6. RLS em TODAS as novas tabelas
-- =============================================================================

alter table public.application_scorecards enable row level security;
alter table public.interviews enable row level security;
alter table public.audit_logs enable row level security;
alter table public.company_settings enable row level security;

-- application_scorecards (apenas RH/Admin)
create policy "scorecards_select_staff"
  on public.application_scorecards for select
  to authenticated
  using ((select private.is_staff()));

create policy "scorecards_insert_staff"
  on public.application_scorecards for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "scorecards_delete_staff"
  on public.application_scorecards for delete
  to authenticated
  using ((select private.is_staff()));

-- interviews (apenas RH/Admin)
create policy "interviews_select_staff"
  on public.interviews for select
  to authenticated
  using ((select private.is_staff()));

create policy "interviews_insert_staff"
  on public.interviews for insert
  to authenticated
  with check ((select private.is_staff()));

create policy "interviews_update_staff"
  on public.interviews for update
  to authenticated
  using ((select private.is_staff()))
  with check ((select private.is_staff()));

create policy "interviews_delete_staff"
  on public.interviews for delete
  to authenticated
  using ((select private.is_staff()));

-- audit_logs (leitura apenas Admin/Staff; inserção Staff)
create policy "audit_logs_select_staff"
  on public.audit_logs for select
  to authenticated
  using ((select private.is_staff()));

create policy "audit_logs_insert_staff"
  on public.audit_logs for insert
  to authenticated
  with check ((select private.is_staff()));

-- company_settings (leitura pública para renderizar portal white-label; edição apenas Admin)
create policy "company_settings_select_public"
  on public.company_settings for select
  to anon, authenticated
  using (true);

create policy "company_settings_update_admin"
  on public.company_settings for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

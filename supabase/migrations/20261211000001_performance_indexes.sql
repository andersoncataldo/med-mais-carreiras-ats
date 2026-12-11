-- =============================================================================
-- Med Mais Saúde ATS — Migration v4: Índices Compostos de Performance & LGPD
-- =============================================================================

create index if not exists jobs_published_pool_idx
  on public.jobs (status, is_talent_pool, published_at desc);

create index if not exists applications_stage_created_idx
  on public.applications (stage, created_at desc);

create index if not exists candidates_lgpd_retention_idx
  on public.candidates (lgpd_retention_until);

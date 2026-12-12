-- =============================================================================
-- Med Mais Saúde ATS — Migration v5: Hybrid RAG (pgvector + FTS PT-BR) & SLA
-- =============================================================================

-- 1. Extensões no schema `extensions` (padrão Supabase Security Advisors)
create extension if not exists vector with schema extensions;
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- 2. SLA por etapa + colunas de análise RAG/IA em `applications`
alter table public.applications
  add column if not exists stage_entered_at timestamptz not null default now(),
  add column if not exists ai_affinity_score smallint
    check (ai_affinity_score is null or ai_affinity_score between 0 and 100),
  add column if not exists ai_analysis jsonb,
  add column if not exists ai_analyzed_at timestamptz;

update public.applications
  set stage_entered_at = coalesce(updated_at, created_at)
  where stage_entered_at is not null;

create or replace function public.sync_application_stage_entered_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.stage is distinct from old.stage then
    new.stage_entered_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists trg_applications_stage_entered_at on public.applications;
create trigger trg_applications_stage_entered_at
  before update on public.applications
  for each row execute function public.sync_application_stage_entered_at();

create index if not exists applications_stage_entered_idx
  on public.applications (stage, stage_entered_at asc);

-- 3. Colunas RAG (texto extraído, skills, FTS português e vetor 768d) em `candidates`
alter table public.candidates
  add column if not exists resume_extracted_text text,
  add column if not exists extracted_skills text[] not null default '{}',
  add column if not exists rag_search_tsv tsvector,
  add column if not exists rag_embedding extensions.vector(768),
  add column if not exists rag_indexed_at timestamptz;

create or replace function public.refresh_candidate_rag_tsv()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
declare
  combined text;
begin
  combined := concat_ws(
    ' ',
    coalesce(new.full_name, ''),
    coalesce(new.city, ''),
    coalesce(new.state, ''),
    coalesce(new.professional_summary, ''),
    coalesce(array_to_string(new.extracted_skills, ' '), ''),
    coalesce(left(new.resume_extracted_text, 12000), '')
  );
  new.rag_search_tsv := to_tsvector('portuguese', extensions.unaccent(combined));
  return new;
end;
$$;

drop trigger if exists trg_candidates_rag_tsv on public.candidates;
create trigger trg_candidates_rag_tsv
  before insert or update of full_name, city, state, professional_summary, extracted_skills, resume_extracted_text
  on public.candidates
  for each row execute function public.refresh_candidate_rag_tsv();

-- Backfill do índice FTS para candidatos já existentes
update public.candidates
set rag_search_tsv = to_tsvector(
  'portuguese',
  extensions.unaccent(
    concat_ws(
      ' ',
      coalesce(full_name, ''),
      coalesce(city, ''),
      coalesce(state, ''),
      coalesce(professional_summary, ''),
      coalesce(array_to_string(extracted_skills, ' '), ''),
      coalesce(left(resume_extracted_text, 12000), '')
    )
  )
);

create index if not exists candidates_rag_tsv_idx
  on public.candidates using gin (rag_search_tsv);

create index if not exists candidates_rag_embedding_hnsw_idx
  on public.candidates using hnsw (rag_embedding extensions.vector_cosine_ops);

-- 4. Função RPC de Busca Híbrida (RRF: Full-Text PT-BR + Vetor pgvector)
-- `security invoker` garante que o RLS da tabela `candidates` seja sempre respeitado.
create or replace function public.hybrid_search_talents(
  query_text text,
  query_embedding extensions.vector(768) default null,
  match_limit int default 20
)
returns table (
  candidate_id uuid,
  fts_rank double precision,
  vector_similarity double precision,
  rrf_score double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with clean_query as (
    select
      nullif(trim(coalesce(query_text, '')), '') as raw_q,
      websearch_to_tsquery('portuguese', extensions.unaccent(coalesce(query_text, ''))) as tsq
  ),
  fts_matches as (
    select
      c.id,
      ts_rank_cd(c.rag_search_tsv, cq.tsq)::double precision as rank_val,
      row_number() over (order by ts_rank_cd(c.rag_search_tsv, cq.tsq) desc) as rn
    from public.candidates c
    cross join clean_query cq
    where cq.raw_q is not null
      and c.rag_search_tsv @@ cq.tsq
    limit greatest(match_limit * 2, 20)
  ),
  vec_matches as (
    select
      c.id,
      (1 - (c.rag_embedding <=> query_embedding))::double precision as sim_val,
      row_number() over (order by c.rag_embedding <=> query_embedding asc) as rn
    from public.candidates c
    where query_embedding is not null
      and c.rag_embedding is not null
    limit greatest(match_limit * 2, 20)
  ),
  combined as (
    select
      coalesce(f.id, v.id) as candidate_id,
      coalesce(f.rank_val, 0)::double precision as fts_rank,
      coalesce(v.sim_val, 0)::double precision as vector_similarity,
      (
        coalesce(1.0 / (60 + f.rn), 0.0) +
        coalesce(1.0 / (60 + v.rn), 0.0)
      )::double precision as rrf_score
    from fts_matches f
    full outer join vec_matches v on f.id = v.id
  )
  select
    candidate_id,
    fts_rank,
    vector_similarity,
    rrf_score
  from combined
  order by rrf_score desc, vector_similarity desc, fts_rank desc
  limit least(greatest(match_limit, 1), 50);
$$;

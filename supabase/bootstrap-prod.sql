-- =============================================================================
-- Bootstrap LIMPO de Produção — Med Mais Saúde Ltda (Distribuidora Mais Saúde)
-- Execute este arquivo no Supabase de produção APÓS aplicar as migrations
-- (`supabase db push`). NÃO contém vagas ou candidatos fictícios de teste.
-- =============================================================================

-- 1. Áreas oficiais da empresa (editáveis depois em /admin/administracao)
insert into public.departments (name, slug, sort_order) values
  ('Tecnologia', 'tecnologia', 1),
  ('Compras', 'compras', 2),
  ('Vendas', 'vendas', 3),
  ('RCA', 'rca', 4),
  ('Logística', 'logistica', 5),
  ('Serviços Gerais', 'servicos-gerais', 6),
  ('Financeiro', 'financeiro', 7),
  ('Adm de Vendas', 'adm-de-vendas', 8),
  ('Adm de Dados', 'adm-de-dados', 9),
  ('Marketing', 'marketing', 10),
  ('Televendas', 'televendas', 11),
  ('Supervisão', 'supervisao', 12),
  ('Gerência', 'gerencia', 13)
on conflict (slug) do nothing;

-- 2. Registro inicial de configurações white-label
insert into public.company_settings (id) values (1) on conflict (id) do nothing;

-- 3. Opcional: vaga permanente para o Banco de Talentos Geral (inscrição espontânea)
insert into public.jobs (
  slug, title, department_id, location_city, location_state,
  work_model, employment_type, vacancies_count, show_salary, is_pcd_affirmative,
  summary, description, requirements, benefits, status, published_at, is_talent_pool
)
values (
  'banco-de-talentos-geral-med-mais',
  'Banco de Talentos Geral — Med Mais Saúde',
  (select id from public.departments where slug = 'gerencia'),
  'Goiânia', 'GO', 'presencial', 'clt', 10, false, true,
  'Cadastre seu currículo em nosso Banco de Talentos para futuras oportunidades nas áreas da distribuidora.',
  'Ao cadastrar seu currículo aqui, nosso time de Recrutamento e Seleção consulta seu perfil prioritariamente sempre que novas posições forem abertas.',
  E'- Interesse em atuar no segmento de distribuição de saúde\n- Informe no resumo profissional a área em que deseja atuar',
  E'- Vale-alimentação / refeição\n- Plano de saúde e odontológico\n- Oportunidade de crescimento interno',
  'published', now(), true
)
on conflict (slug) do nothing;

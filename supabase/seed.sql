-- =============================================================================
-- Seed inicial — Med Mais Saúde (Distribuidora Mais Saúde / Grupo Mais)
-- Contém as 13 áreas reais da empresa + vagas e candidaturas de demonstração.
-- =============================================================================

-- 1. Departamentos / Áreas oficiais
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

-- 2. Vagas de demonstração alinhadas ao perfil de distribuidora de saúde
insert into public.jobs (
  id, slug, title, department_id, location_city, location_state,
  work_model, employment_type, vacancies_count, salary_min, salary_max,
  show_salary, is_pcd_affirmative, summary, description, requirements,
  differentials, benefits, status, published_at
)
values
  (
    '11111111-1111-4111-8111-111111111101',
    'desenvolvedor-full-stack-pleno',
    'Desenvolvedor(a) Full-Stack Pleno',
    (select id from public.departments where slug = 'tecnologia'),
    'Goiânia', 'GO', 'hibrido', 'clt', 1, 6500, 8500, true, false,
    'Atue na evolução dos sistemas internos, integrações ERP/WMS e portais digitais do Grupo Mais.',
    'Buscamos uma pessoa desenvolvedora Full-Stack para integrar o time de Tecnologia da Med Mais Saúde. Você será responsável por construir e manter aplicações web corporativas, integrações com nosso ERP de distribuição, automações internas e APIs escaláveis que sustentam a operação diária.',
    E'- Experiência sólida com TypeScript, React / Next.js e Node.js\n- Domínio de bancos relacionais (PostgreSQL / Supabase)\n- Conhecimento de APIs REST, Git e boas práticas de segurança\n- Facilidade de comunicação com áreas de negócio (Comercial, Logística e Financeiro)',
    E'- Experiência com integrações de ERP (WinThor, Sankhya ou TOTVS)\n- Conhecimento em Docker, Linux e observabilidade',
    E'- Vale-alimentação / refeição\n- Plano de saúde e odontológico\n- Modelo híbrido flexível\n- Day off no aniversário\n- Auxílio educação e treinamentos',
    'published', now() - interval '4 days'
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'auxiliar-de-logistica-separacao-expedicao',
    'Auxiliar de Logística — Separação e Expedição',
    (select id from public.departments where slug = 'logistica'),
    'Goiânia', 'GO', 'presencial', 'clt', 3, 2100, 2450, true, true,
    'Responsável pela conferência, separação e expedição segura de medicamentos e materiais hospitalares.',
    'Nosso centro de distribuição é o coração da Med Mais Saúde. Como Auxiliar de Logística, você atuará no recebimento, armazenagem, separação de pedidos via coletor de dados, conferência de lotes e validade e preparação de cargas conforme boas práticas sanitárias.',
    E'- Ensino médio completo\n- Atenção aos detalhes, organização e comprometimento com prazos\n- Disponibilidade para atuação presencial no Centro de Distribuição',
    E'- Experiência anterior em distribuidora de medicamentos, alimentos ou centro logístico\n- Vivência com sistema WMS e coletor de dados',
    E'- Vale-transporte ou auxílio combustível\n- Vale-alimentação\n- Plano de saúde após período de experiência\n- Prêmio por assiduidade',
    'published', now() - interval '6 days'
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'representante-comercial-autonomo-rca-saude',
    'Representante Comercial Autônomo (RCA)',
    (select id from public.departments where slug = 'rca'),
    'Goiânia', 'GO', 'presencial', 'rca', 2, null, null, false, false,
    'Expansão e gestão de carteira de farmácias, clínicas e hospitais com excelente estrutura comercial.',
    'Procuramos Representantes Comerciais Autônomos (RCAs) com perfil consultivo e foco em relacionamento para representar o portfólio da Distribuidora Mais Saúde em rotas estratégicas. Oferecemos mix competitivo, logística ágil e suporte completo do time de Adm de Vendas.',
    E'- Experiência comprovada em vendas externas B2B\n- Registro ativo no CORE ou disponibilidade para regularização\n- Veículo próprio e CNH categoria B\n- Boa capacidade de negociação e gestão de metas',
    E'- Carteira ativa no canal farma, hospitalar ou clínicas\n- Vivência com aplicativos de força de vendas',
    E'- Comissionamento atrativo e campanhas de premiação\n- Suporte comercial e pós-venda dedicado\n- Portfólio amplo com entrega rápida',
    'published', now() - interval '2 days'
  ),
  (
    '11111111-1111-4111-8111-111111111104',
    'consultor-de-televendas-ativo',
    'Consultor(a) de Televendas Ativo',
    (select id from public.departments where slug = 'televendas'),
    'Goiânia', 'GO', 'presencial', 'clt', 2, 2300, 4800, true, false,
    'Atendimento consultivo e vendas ativas por telefone e WhatsApp para clientes B2B da área de saúde.',
    'Venha fazer parte da equipe de Televendas da Med Mais Saúde! Você será responsável por atender e prospectar farmácias e clínicas, apresentar campanhas comerciais, negociar condições de pagamento e garantir a recorrência dos pedidos.',
    E'- Ensino médio completo (desejável superior cursando em Administração ou áreas afins)\n- Boa comunicação verbal e escrita\n- Perfil dinâmico, resiliência e foco em resultados',
    E'- Experiência em televendas B2B ou distribuidora\n- Conhecimento em CRM e pacote Office',
    E'- Salário fixo + comissão sem teto\n- Vale-alimentação e vale-transporte\n- Plano de saúde\n- Ambiente colaborativo e plano de carreira',
    'published', now() - interval '5 days'
  ),
  (
    '11111111-1111-4111-8111-111111111105',
    'analista-de-compras-medicamentos',
    'Analista de Compras — Linha Farma e Hospitalar',
    (select id from public.departments where slug = 'compras'),
    'Goiânia', 'GO', 'presencial', 'clt', 1, 4200, 5600, true, false,
    'Negociação com indústrias farmacêuticas, planejamento de estoque e análise de giro e margens.',
    'O setor de Compras é estratégico para garantir competitividade e disponibilidade de produtos críticos de saúde. Você conduzirá cotações, negociações com laboratórios, análise de curva ABC, controle de rupturas e acompanhamento de pedidos até o recebimento.',
    E'- Ensino superior completo ou cursando em Administração, Farmácia, Economia ou Logística\n- Experiência com negociação de compras e gestão de estoque\n- Excel intermediário/avançado',
    E'- Vivência em distribuidora farmacêutica ou hospitalar\n- Conhecimento em Power BI e indicadores de estoque (cobertura, ruptura, GMROI)',
    E'- Vale-alimentação / refeição\n- Plano de saúde e odontológico\n- Seguro de vida\n- Bonificação por metas',
    'published', now() - interval '3 days'
  ),
  (
    '11111111-1111-4111-8111-111111111106',
    'assistente-administrativo-de-vendas',
    'Assistente Administrativo de Vendas',
    (select id from public.departments where slug = 'adm-de-vendas'),
    'Goiânia', 'GO', 'presencial', 'clt', 1, 2400, 3000, true, true,
    'Apoio operacional à equipe comercial, cadastro de clientes, liberação de pedidos e relatórios.',
    'Atue no suporte direto aos vendedores externos, RCAs e supervisão comercial. Suas atividades incluem conferência documental de clientes (Alvará Sanitário, CRF/AFE), acompanhamento de pedidos, tratamento de devoluções e atualização de planilhas gerenciais.',
    E'- Ensino médio completo ou superior cursando\n- Domínio de Excel e digitação ágil\n- Organização e perfil analítico',
    E'- Experiência em backoffice comercial ou faturamento\n- Conhecimento de documentação sanitária para vendas de medicamentos',
    E'- Vale-alimentação\n- Vale-transporte\n- Plano de saúde\n- Possibilidade real de crescimento interno',
    'published', now() - interval '1 day'
  ),
  (
    '11111111-1111-4111-8111-111111111107',
    'analista-de-dados-bi-comercial',
    'Analista de Dados e BI Comercial (Rascunho)',
    (select id from public.departments where slug = 'adm-de-dados'),
    'Goiânia', 'GO', 'hibrido', 'clt', 1, 5000, 6800, false, false,
    'Estruturação de indicadores comerciais, higienização de cadastro e dashboards gerenciais.',
    'Vaga em estruturação para reforçar o time de Adm de Dados com dashboards em Power BI, SQL e governança de cadastros de produtos e clientes.',
    E'- Domínio de SQL e Power BI\n- Experiência com modelagem de dados e KPIs comerciais',
    E'- Conhecimento em Python para automação de dados',
    E'- Vale-alimentação\n- Plano de saúde',
    'draft', null
  )
on conflict (slug) do nothing;

-- Vaga permanente de Banco de Talentos Geral (inscrição espontânea)
insert into public.jobs (
  id, slug, title, department_id, location_city, location_state,
  work_model, employment_type, vacancies_count, show_salary, is_pcd_affirmative,
  summary, description, requirements, benefits, status, published_at, is_talent_pool
)
values (
  '11111111-1111-4111-8111-111111111199',
  'banco-de-talentos-geral-med-mais',
  'Banco de Talentos Geral — Med Mais Saúde',
  (select id from public.departments where slug = 'gerencia'),
  'Goiânia', 'GO', 'presencial', 'clt', 10, false, true,
  'Não encontrou uma vaga aberta na sua área hoje? Cadastre seu currículo em nosso Banco de Talentos prioritário.',
  'Na Med Mais Saúde estamos sempre em crescimento nas áreas de Logística, Comercial, RCA, Televendas, Compras, Financeiro, Adm de Vendas, Dados, Marketing e Tecnologia. Ao cadastrar seu perfil aqui, nosso time de RH entra em contato assim que surgir uma oportunidade alinhada à sua experiência.',
  E'- Interesse em atuar no segmento de distribuição de saúde\n- Comprometimento, ética e foco em resultados\n- Informe no resumo profissional qual área de interesse você busca',
  E'- Vale-alimentação / refeição\n- Plano de saúde e odontológico\n- Oportunidade real de carreira no Grupo Mais',
  'published', now(), true
)
on conflict (slug) do nothing;

-- 3. Perguntas de triagem para as vagas
insert into public.job_questions (job_id, question_text, question_type, is_required, is_knockout, expected_answer, sort_order) values
  ('11111111-1111-4111-8111-111111111101', 'Possui experiência prática com TypeScript e React/Next.js?', 'yes_no', true, true, 'Sim', 1),
  ('11111111-1111-4111-8111-111111111101', 'Qual sua pretensão salarial (CLT) e disponibilidade de início?', 'text', true, false, null, 2),
  ('11111111-1111-4111-8111-111111111102', 'Possui disponibilidade para atuar presencialmente no Centro de Distribuição?', 'yes_no', true, true, 'Sim', 1),
  ('11111111-1111-4111-8111-111111111102', 'Já trabalhou com separação de pedidos ou coletor de dados (WMS)?', 'yes_no', true, false, 'Sim', 2),
  ('11111111-1111-4111-8111-111111111103', 'Possui veículo próprio e CNH categoria B ativa?', 'yes_no', true, true, 'Sim', 1),
  ('11111111-1111-4111-8111-111111111103', 'Quais regiões ou cidades você já atende atualmente?', 'text', true, false, null, 2),
  ('11111111-1111-4111-8111-111111111104', 'Possui experiência com vendas ativas por telefone ou WhatsApp?', 'yes_no', true, false, 'Sim', 1),
  ('11111111-1111-4111-8111-111111111105', 'Possui experiência em compras no segmento farmacêutico ou hospitalar?', 'yes_no', true, false, 'Sim', 1)
on conflict do nothing;

-- 4. Candidatos de demonstração (dados fictícios para testes do Kanban e Banco de Talentos)
insert into public.candidates (id, full_name, email, phone, city, state, linkedin_url, professional_summary, is_pcd) values
  ('22222222-2222-4222-8222-222222222201', 'Lucas Henrique Almeida', 'lucas.almeida.demo@example.com', '62991234501', 'Goiânia', 'GO', 'https://linkedin.com/in/lucas-almeida-demo', 'Desenvolvedor Full-Stack com 4 anos de experiência em TypeScript, Next.js, Node.js e PostgreSQL.', false),
  ('22222222-2222-4222-8222-222222222202', 'Mariana Costa Ferreira', 'mariana.ferreira.demo@example.com', '62991234502', 'Aparecida de Goiânia', 'GO', 'https://linkedin.com/in/mariana-ferreira-demo', 'Engenheira de Software focada em integrações ERP, APIs REST e bancos Postgres.', false),
  ('22222222-2222-4222-8222-222222222203', 'Rafael Souza Oliveira', 'rafael.oliveira.demo@example.com', '62991234503', 'Goiânia', 'GO', null, 'Experiência de 3 anos em centro de distribuição farmacêutica com WMS, expedição e controle de validade.', false),
  ('22222222-2222-4222-8222-222222222204', 'Camila Ribeiro Santos', 'camila.santos.demo@example.com', '62991234504', 'Anápolis', 'GO', 'https://linkedin.com/in/camila-santos-demo', 'Representante comercial B2B há 6 anos com carteira de farmácias e clínicas no eixo Goiânia-Anápolis.', false),
  ('22222222-2222-4222-8222-222222222205', 'João Pedro Martins', 'joao.martins.demo@example.com', '62991234505', 'Goiânia', 'GO', null, 'Consultor de televendas ativo com histórico de superação de metas em distribuidora.', false),
  ('22222222-2222-4222-8222-222222222206', 'Fernanda Lima Nogueira', 'fernanda.nogueira.demo@example.com', '62991234506', 'Goiânia', 'GO', 'https://linkedin.com/in/fernanda-nogueira-demo', 'Compradora sênior do canal farma/hospitalar com domínio de curva ABC, Excel avançado e Power BI.', false),
  ('22222222-2222-4222-8222-222222222207', 'Diego Carvalho Mendes', 'diego.mendes.demo@example.com', '62991234507', 'Senador Canedo', 'GO', null, 'Auxiliar administrativo e faturamento com experiência em conferência documental e Excel.', true),
  ('22222222-2222-4222-8222-222222222208', 'Patrícia Gomes Rocha', 'patricia.rocha.demo@example.com', '62991234508', 'Goiânia', 'GO', 'https://linkedin.com/in/patricia-rocha-demo', 'Desenvolvedora Front-End React/Tailwind buscando transição para Full-Stack.', false)
on conflict (email) do nothing;

-- 5. Candidaturas de demonstração distribuídas no funil Kanban
insert into public.applications (id, protocol, job_id, candidate_id, stage, rating, answers, source, created_at) values
  (
    '33333333-3333-4333-8333-333333333301', 'MMS-2026-1001',
    '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201',
    'entrevista_gestor', 5,
    '{"Possui experiência prática com TypeScript e React/Next.js?": "Sim", "Qual sua pretensão salarial (CLT) e disponibilidade de início?": "R$ 7.800 CLT, início em 15 dias"}'::jsonb,
    'portal', now() - interval '3 days'
  ),
  (
    '33333333-3333-4333-8333-333333333302', 'MMS-2026-1002',
    '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222202',
    'triagem', 4,
    '{"Possui experiência prática com TypeScript e React/Next.js?": "Sim", "Qual sua pretensão salarial (CLT) e disponibilidade de início?": "R$ 8.000, início imediato"}'::jsonb,
    'linkedin', now() - interval '2 days'
  ),
  (
    '33333333-3333-4333-8333-333333333303', 'MMS-2026-1003',
    '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222208',
    'banco_talentos', 3,
    '{"Possui experiência prática com TypeScript e React/Next.js?": "Sim", "Qual sua pretensão salarial (CLT) e disponibilidade de início?": "R$ 5.500, imediato"}'::jsonb,
    'portal', now() - interval '3 days'
  ),
  (
    '33333333-3333-4333-8333-333333333304', 'MMS-2026-1004',
    '11111111-1111-4111-8111-111111111102', '22222222-2222-4222-8222-222222222203',
    'proposta', 5,
    '{"Possui disponibilidade para atuar presencialmente no Centro de Distribuição?": "Sim", "Já trabalhou com separação de pedidos ou coletor de dados (WMS)?": "Sim"}'::jsonb,
    'portal', now() - interval '5 days'
  ),
  (
    '33333333-3333-4333-8333-333333333305', 'MMS-2026-1005',
    '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222204',
    'entrevista_rh', 4,
    '{"Possui veículo próprio e CNH categoria B ativa?": "Sim", "Quais regiões ou cidades você já atende atualmente?": "Goiânia, Anápolis e região metropolitana"}'::jsonb,
    'indicacao', now() - interval '1 day'
  ),
  (
    '33333333-3333-4333-8333-333333333306', 'MMS-2026-1006',
    '11111111-1111-4111-8111-111111111104', '22222222-2222-4222-8222-222222222205',
    'inscrito', null,
    '{"Possui experiência com vendas ativas por telefone ou WhatsApp?": "Sim"}'::jsonb,
    'portal', now() - interval '12 hours'
  ),
  (
    '33333333-3333-4333-8333-333333333307', 'MMS-2026-1007',
    '11111111-1111-4111-8111-111111111105', '22222222-2222-4222-8222-222222222206',
    'contratado', 5,
    '{"Possui experiência em compras no segmento farmacêutico ou hospitalar?": "Sim"}'::jsonb,
    'portal', now() - interval '3 days'
  ),
  (
    '33333333-3333-4333-8333-333333333308', 'MMS-2026-1008',
    '11111111-1111-4111-8111-111111111106', '22222222-2222-4222-8222-222222222207',
    'inscrito', null,
    '{}'::jsonb,
    'portal', now() - interval '6 hours'
  )
on conflict (protocol) do nothing;

-- 6. Notas, histórico, scorecards, entrevistas e auditoria de exemplo
insert into public.application_notes (application_id, author_name, content) values
  ('33333333-3333-4333-8333-333333333301', 'Equipe RH', 'Excelente comunicação na entrevista inicial. Já integrou Next.js + Supabase em produção.'),
  ('33333333-3333-4333-8333-333333333304', 'Equipe RH', 'Experiência comprovada com WMS e lotes farmacêuticos. Aprovado pelo supervisor de logística.')
on conflict do nothing;

insert into public.application_events (application_id, actor_name, event_type, from_stage, to_stage) values
  ('33333333-3333-4333-8333-333333333301', 'Portal de Carreiras', 'created', null, 'inscrito'),
  ('33333333-3333-4333-8333-333333333301', 'Equipe RH', 'stage_changed', 'inscrito', 'triagem'),
  ('33333333-3333-4333-8333-333333333301', 'Equipe RH', 'stage_changed', 'triagem', 'entrevista_rh'),
  ('33333333-3333-4333-8333-333333333301', 'Equipe RH', 'stage_changed', 'entrevista_rh', 'entrevista_gestor'),
  ('33333333-3333-4333-8333-333333333304', 'Portal de Carreiras', 'created', null, 'inscrito'),
  ('33333333-3333-4333-8333-333333333304', 'Equipe RH', 'stage_changed', 'inscrito', 'proposta'),
  ('33333333-3333-4333-8333-333333333307', 'Portal de Carreiras', 'created', null, 'inscrito'),
  ('33333333-3333-4333-8333-333333333307', 'Equipe RH', 'stage_changed', 'proposta', 'contratado')
on conflict do nothing;

-- Atualiza UTMs, scores de triagem e data de contratação nas candidaturas demo
update public.applications set utm_source = 'linkedin', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333301';
update public.applications set utm_source = 'linkedin', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333302';
update public.applications set utm_source = 'portal', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333303';
update public.applications set utm_source = 'whatsapp', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333304';
update public.applications set utm_source = 'indicacao', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333305';
update public.applications set utm_source = 'whatsapp', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333306';
update public.applications set utm_source = 'portal', screening_score = 100, knockout_passed = true, hired_at = now() - interval '12 hours' where id = '33333333-3333-4333-8333-333333333307';
update public.applications set utm_source = 'cartaz', screening_score = 100, knockout_passed = true where id = '33333333-3333-4333-8333-333333333308';

-- Scorecard e entrevista agendada de exemplo
insert into public.application_scorecards (application_id, evaluator_name, technical_score, communication_score, culture_score, segment_score, recommendation, summary) values
  ('33333333-3333-4333-8333-333333333301', 'Equipe RH', 5, 5, 5, 4, 'strong_yes', 'Forte domínio técnico em Next.js/Postgres e ótima postura colaborativa.')
on conflict do nothing;

insert into public.interviews (application_id, interviewer_name, scheduled_at, duration_minutes, format, location_or_link, notes, status) values
  ('33333333-3333-4333-8333-333333333301', 'Liderança Tecnologia', now() + interval '2 days', 45, 'online', 'https://meet.google.com/med-mais-demo', 'Entrevista técnica e apresentação de arquitetura de integrações.', 'scheduled'),
  ('33333333-3333-4333-8333-333333333305', 'Supervisão Comercial', now() + interval '1 day', 30, 'presencial', 'Matriz Distribuidora Mais Saúde — Goiânia/GO', 'Alinhamento de carteira RCA e rotas estratégicas.', 'scheduled')
on conflict do nothing;

insert into public.audit_logs (actor_name, actor_email, action, entity_type, entity_id, details) values
  ('Sistema', 'sistema@dmmsaude.com.br', 'seed.initialized', 'system', 'initial', '{"areas": 13, "vagas": 7}'::jsonb)
on conflict do nothing;

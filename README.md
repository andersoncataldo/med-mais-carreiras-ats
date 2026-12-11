?# Med Mais Saúde — Portal de Vagas & ATS Open Source

Plataforma open source de recrutamento e seleção (**Portal Público de Carreiras + ATS com Kanban e Banco de Talentos**), construída com **Next.js 16 (App Router) + TypeScript + Tailwind CSS + Supabase (PostgreSQL, Auth, Storage e RLS)** e identidade visual inspirada na **Central Grupo Mais**.

## Funcionalidades incluídas no MVP

- **Portal Público de Carreiras (`/`)**: busca e filtros por área (13 áreas da distribuidora), modelo de trabalho, tipo de contrato (CLT, PJ, RCA, Estágio etc.) e destaque PcD.
- **Página da Vaga + Candidatura Rápida (`/vagas/[slug]`)**: SEO + metadados **Google for Jobs (`JobPosting` JSON-LD)**, botão de compartilhar no WhatsApp, perguntas de triagem/knockout, upload privado de currículo PDF (até 5 MB), aceite LGPD e geração de protocolo único (`MMS-2026-XXXXXX`).
- **Acompanhamento de Status (`/acompanhar`)**: consulta pública segura por protocolo + e-mail com linha do tempo visual.
- **Privacidade & LGPD (`/lgpd`)**: política transparente e formulário de solicitação de exportação/exclusão de dados.
- **Login Corporativo (`/login`)**: fiel ao design da Central, com botões de acesso rápido (Admin / Recrutador) em modo de testes (`NEXT_PUBLIC_ENABLE_DEV_LOGIN=true`).
- **Painel ATS do RH (`/admin`)**:
  - **Visão Geral (`/admin`)**: KPIs e distribuição do funil.
  - **Gestão de Vagas (`/admin/vagas`)**: criar, editar, publicar/pausar/encerrar, perguntas de triagem e link público.
  - **Kanban de Candidatos (`/admin/kanban`)**: arrastar e soltar entre as 8 etapas (`Inscrito`, `Triagem`, `Entrevista RH`, `Entrevista Gestor`, `Proposta`, `Contratado`, `Banco de Talentos`, `Reprovado`), drawer detalhado com nota 1–5 estrelas, currículo PDF por link assinado, anotações internas, histórico e **botão de WhatsApp com mensagem pronta**.
  - **Banco de Talentos (`/admin/talentos`)**: pesquisa global de candidatos, filtro PcD e validade de retenção LGPD.

---

## Como rodar localmente (100% gratuito com Docker + Supabase Local)

### Pré-requisitos
- Node.js 20+
- **Docker Desktop** aberto e em execução

### Passos

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env.local` (`Copy-Item .env.example .env.local` no PowerShell ou `cp .env.example .env.local`) e defina `DEV_LOGIN_PASSWORD` (usada só pelo Acesso Rápido de testes). As chaves do Supabase você obtém no passo 3.

3. Suba o Supabase local via Docker (sobe PostgreSQL + Auth + Storage + aplica migrations e `seed.sql` automaticamente):
   ```bash
   npm run db:start
   ```
   > Após iniciar, o Supabase Studio fica disponível em `http://127.0.0.1:54323` e a API em `http://127.0.0.1:54321`.
   > Rode `npx supabase status` e cole `PUBLISHABLE_KEY` em `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SECRET_KEY` em `SUPABASE_SECRET_KEY` no `.env.local`.

4. Inicie o servidor Next.js:
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:3000`.

5. Para testar o Painel do RH:
   - Acesse `http://localhost:3000/login`
   - Clique em **Entrar Admin** ou **Entrar Recrutador** (no bloco de Acesso Rápido).

---

## Lembretes antes de publicar no GitHub público e subir na empresa

1. **Logo oficial:** substitua `public/logo-med-mais.svg` pela logo oficial da Med Mais Saúde (ou aponte `NEXT_PUBLIC_COMPANY_LOGO_PATH` para `/logo-oficial.png`).
2. **Segredos:** nunca faça commit de `.env.local` (já está no `.gitignore`).
3. **Produção — desative o acesso rápido:** defina `NEXT_PUBLIC_ENABLE_DEV_LOGIN=false` no servidor de produção!
4. **Banco oficial da empresa (Supabase):**
   - Atualize `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SUPABASE_SECRET_KEY` no ambiente de produção.
   - Aplique a migration em `supabase/migrations/20261210000001_initial_schema.sql`.
   - Crie os usuários reais de RH no Supabase Auth definindo `app_metadata: { "role": "admin" }` ou `{ "role": "recruiter" }`.
5. **Deploy via Docker:**
   ```bash
   docker compose up --build -d
   ```


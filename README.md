# Med Mais Saúde — Portal de Carreiras & ATS Open Source

Plataforma open source de recrutamento e seleção (**Portal Público de Carreiras + Área Autenticada do Candidato + ATS Empresarial com Kanban, Propostas Digitais e Banco de Talentos**), construída com **Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 + Supabase (PostgreSQL 17, Auth, Storage privado e RLS)** e design system fiel à **Central Grupo Mais**.

Projetada para ser **100% gratuita, self-hosted e white-label**: todas as referências corporativas são configuráveis por variáveis de ambiente e pela tela de Ajustes no painel Admin.

---

## Principais Funcionalidades

### 1. Portal Público de Carreiras
- **Mural de Vagas (`/`)**: busca instantânea, chips horizontais por área (13 departamentos da distribuidora), filtros por modelo de trabalho, tipo de contrato (`CLT`, `PJ`, `RCA`, `Estágio`, `Temporário`, `Jovem Aprendiz`), filtro PcD e Banco de Talentos espontâneo.
- **Página da Vaga + Candidatura Rápida (`/vagas/[slug]`)**: SEO técnico completo com **Google for Jobs (`JobPosting` JSON-LD)**, compartilhamento direto no WhatsApp, perguntas de triagem/knockout com pontuação automática (`match_score`), upload privado de currículo em PDF (até 5 MB), aceite LGPD e geração de protocolo único (`MMS-2026-XXXXXX`).
- **Acompanhamento Transparente (`/acompanhar`)**: consulta pública segura por protocolo + e-mail exato (com rate limit), linha do tempo das etapas e opção de retorno humanizado.
- **Carta Proposta Digital (`/proposta/[token]`)**: link seguro com expiração (`expires_at`), aceite ou recusa com confirmação, registro de auditoria e checklist interativo de documentos de admissão.
- **Privacidade & LGPD (`/lgpd`)**: política transparente e protocolo de solicitação de exportação ou exclusão/anonimização definitiva de dados pessoais.
- **Integrações SEO e Agregadores**: `/robots.txt`, `/sitemap.xml` dinâmico e feed XML de vagas (`/api/public/feed.xml`) para Indeed/Jooble/agregadores.

### 2. Área Autenticada do Candidato
- **Cadastro e Login (`/candidato/entrar`)**: fluxo dedicado para candidatos com proteção contra sequestro de contas pré-existentes (verificação de e-mail antes de vincular candidaturas anteriores).
- **Painel do Candidato (`/candidato`)**: histórico unificado de candidaturas, status em tempo real, acesso às propostas digitais, gerenciamento de perfil + currículo PDF reutilizável (**preenchimento em 1 clique** nas novas vagas) e autoatendimento LGPD.
- **Modo Flexível**: configurável via `NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN=false` (candidatura rápida aberta com conta opcional) ou `true` (login obrigatório).

### 3. Painel ATS Empresarial do RH (`/admin`)
- **Dashboard Executivo (`/admin`)**: KPIs de vagas ativas, funil visual, tempo médio de contratação, taxa de aceite de propostas, painel de motivos de encerramento, próximas entrevistas (com download de convite `.ics`) e atalho global `Ctrl + K` (Command Palette).
- **Gestão de Vagas (`/admin/vagas`)**: criação/edição com benefícios padrão pré-carregados, data de encerramento (`closes_at`), perguntas de triagem/knockout configuráveis e controle de status (`draft`, `published`, `paused`, `closed`).
- **Kanban de Recrutamento (`/admin/kanban`)**: arrastar e soltar entre 8 etapas (`Inscrito`, `Triagem`, `Entrevista RH`, `Entrevista Gestor`, `Proposta`, `Contratado`, `Banco de Talentos`, `Reprovado`), **ações em massa** (seleção múltipla), comparador lado a lado de candidatos, e Drawer completo em 5 abas:
  1. **Perfil & Currículo**: visualização segura via URL assinada temporária, nota 1–5 estrelas e botão de WhatsApp com template dinâmico.
  2. **Scorecard**: avaliação estruturada por critérios + recomendação.
  3. **Entrevistas**: agendamento com envio de e-mail + anexo `.ics` (Google/Outlook) e controle de status (`Agendada`, `Concluída`, `Cancelada`).
  4. **Proposta & E-mail**: emissão/reenvio de Carta Proposta Digital e envio de e-mails com templates prontos (convite, aprovação, feedback humanizado).
  5. **Histórico**: timeline completa de movimentações e anotações internas.
- **Banco de Talentos CRM (`/admin/talentos`)**: busca global, filtros por etapa, UF e PcD, validade de retenção LGPD e link direto para o card no Kanban.
- **Administração & Governança (`/admin/administracao`, exclusivo Admin)**: gestão de usuários/RBAC (`admin` e `recruiter` via `app_metadata`), gestão de áreas/departamentos, fila de solicitações LGPD (exportação JSON completa e exclusão/anonimização real em DB + Storage + Auth), exportação CSV protegida contra CSV Injection e trilha de auditoria (`audit_logs`).
- **Ajustes White-Label (`/admin/ajustes`)**: personalização de identidade, benefícios padrão e templates de WhatsApp.

---

## Arquitetura & Segurança

- **RBAC rigoroso no servidor (`app_metadata`)**: permissões `admin` e `recruiter` validadas via `getCurrentStaff()` no backend e reforçadas por **Row Level Security (RLS)** em todas as tabelas do PostgreSQL.
- **Proteções aplicadas**: rate limiting em endpoints públicos e LGPD, proteção contra CSV Formula Injection (CWE-1236), sanitização de HTML em e-mails e de CRLF em arquivos `.ics`, validação de URLs (`http`/`https`) contra XSS, prevenção de Open Redirect, headers HTTP de segurança (`HSTS`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) e isolamento total entre contas de candidatos e contas de RH.
- Consulte [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) para diagramas, modelo de dados e fluxo completo.

---

## Como Rodar Localmente (100% Gratuito com Docker + Supabase Local)

### Pré-requisitos
- **Node.js 20+**
- **Docker Desktop** aberto e em execução

### Passo a passo

1. Instale as dependências:
   ```bash
   npm install
   ```

2. Copie `.env.example` para `.env.local`:
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Defina `DEV_LOGIN_PASSWORD` (usada somente pelos botões de Acesso Rápido em ambiente local).

3. Suba o Supabase local via Docker (PostgreSQL 17, Auth, Storage, Mailpit SMTP + aplica as 4 migrations e `seed.sql` automaticamente):
   ```bash
   npm run db:start
   ```
   > - API Supabase: `http://127.0.0.1:54321`
   > - Supabase Studio: `http://127.0.0.1:54323`
   > - Mailpit (e-mails locais capturados): `http://127.0.0.1:54324`
   >
   > Execute `npx supabase status` e copie `PUBLISHABLE_KEY` para `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `SECRET_KEY` para `SUPABASE_SECRET_KEY` no `.env.local`.

4. Inicie o servidor Next.js:
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:3000`.

5. **Acesso de testes ao Painel do RH (`/login`)**:
   - Com `NEXT_PUBLIC_ENABLE_DEV_LOGIN=true` (padrão local), clique em **Entrar Admin** ou **Entrar Recrutador**.

---

## Scripts de Qualidade, Testes e Banco

```bash
npm run lint        # ESLint 9 (Next Core Web Vitals + TypeScript)
npm run typecheck   # Verificação estrita TypeScript (tsc --noEmit)
npm test            # Suíte automatizada Vitest (segurança, utilitários e triagem)
npm run build       # Build de produção Next.js standalone
npm run db:reset    # Recria banco local com todas as 4 migrations + seed.sql
```

A pipeline de CI em [`.github/workflows/ci.yml`](.github/workflows/ci.yml) executa automaticamente `lint`, `typecheck`, `test` e `build` em cada push e Pull Request.

---

## Checklist para Produção na Empresa

Consulte o guia completo em [`docs/DEPLOY_PRODUCAO.md`](docs/DEPLOY_PRODUCAO.md). Resumo dos itens obrigatórios:

1. **Logo oficial**: substitua `public/logo-med-mais.svg` pela logo oficial (ou ajuste `NEXT_PUBLIC_COMPANY_LOGO_PATH`).
2. **Segredos**: nunca faça commit de `.env.local`, `.env.production` ou `Caddyfile`.
3. **Desativar acesso rápido**: defina obrigatoriamente `NEXT_PUBLIC_ENABLE_DEV_LOGIN=false` em produção.
4. **Supabase de produção**: aplique as 4 migrations (`npx supabase db push`) e rode [`supabase/bootstrap-prod.sql`](supabase/bootstrap-prod.sql) para popular apenas as 13 áreas reais e configurações base (sem dados de demonstração).
5. **Deploy Docker + HTTPS (Caddy)**:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d
   ```
   Verifique a saúde em `GET /api/health`.

---

## Contribuição e Licença

Contribuições são bem-vindas! Leia [`CONTRIBUTING.md`](CONTRIBUTING.md) antes de abrir um Pull Request.
Distribuído sob a licença [`LICENSE`](LICENSE).

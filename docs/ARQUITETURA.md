# Arquitetura do Sistema — Portal de Carreiras & ATS

Este documento descreve a arquitetura técnica, o modelo de segurança (RBAC + RLS), o fluxo de dados e as decisões de engenharia da plataforma.

---

## 1. Visão Geral da Arquitetura

A aplicação adota uma arquitetura **full-stack monolítica modular** sobre **Next.js 16 (App Router)** com backend serverless/containerizado (Route Handlers) e **Supabase** como camada de dados, autenticação e armazenamento privado de currículos.

```mermaid
flowchart LR
    subgraph Client["Navegador (Desktop & Mobile)"]
        Public["Portal Público<br/>/ • /vagas/[slug] • /acompanhar • /proposta/[token]"]
        Cand["Área do Candidato<br/>/candidato • /candidato/entrar"]
        Admin["Painel ATS RH<br/>/admin • /admin/kanban • /admin/vagas • /admin/talentos"]
    end

    subgraph App["Next.js 16 Standalone (Docker / Caddy HTTPS)"]
        Proxy["src/proxy.ts<br/>Sessão Supabase SSR"]
        RSC["Server Components<br/>React.cache + SSR"]
        API["Route Handlers (/api/*)<br/>Zod • Rate Limit • RBAC • Audit"]
    end

    subgraph Data["Supabase (PostgreSQL 17 + Auth + Storage)"]
        PG[("PostgreSQL 17<br/>RLS + Índices Compostos")]
        Auth["Supabase Auth<br/>JWT + app_metadata"]
        Storage["Storage Bucket privado<br/>resumes (URLs assinadas)"]
    end

    SMTP["Servidor SMTP Corporativo<br/>(Mailpit local / M365 / SES)"]

    Public --> Proxy
    Cand --> Proxy
    Admin --> Proxy
    Proxy --> RSC
    Proxy --> API
    RSC --> PG
    API --> PG
    API --> Auth
    API --> Storage
    API --> SMTP
```

---

## 2. Estrutura de Diretórios

```text
src/
├── app/
│   ├── page.tsx                        # Portal público de vagas
│   ├── vagas/[slug]/page.tsx           # Detalhe da vaga + JSON-LD + candidatura
│   ├── acompanhar/page.tsx             # Rastreamento por protocolo + e-mail
│   ├── proposta/[token]/page.tsx       # Carta proposta digital + checklist
│   ├── lgpd/page.tsx                   # Política e solicitações LGPD
│   ├── candidato/                      # Área autenticada do candidato
│   ├── admin/                          # Painel ATS (Dashboard, Vagas, Kanban, Talentos, Admin, Ajustes)
│   ├── api/
│   │   ├── health/                     # Healthcheck de container/load balancer
│   │   ├── public/                     # Endpoints públicos (aplicação, rastreio, feed XML, propostas, LGPD)
│   │   ├── candidate/                  # Endpoints autenticados do candidato (perfil, currículo, LGPD)
│   │   └── admin/                      # Endpoints protegidos do RH/Admin (RBAC + auditoria)
│   ├── robots.ts / sitemap.ts          # SEO técnico dinâmico
│   └── error.tsx / not-found.tsx       # Tratamento global de erros e 404
├── components/
│   ├── public/                         # Mural, formulário de candidatura, compartilhamento
│   ├── candidate/                      # Painel do candidato
│   ├── admin/                          # Shell Central, Kanban, Drawer, Formulário de vagas, CRM, Command Palette
│   └── ui/                             # ConfirmDialog, Toast
└── lib/
    ├── auth.ts                         # getCurrentStaff() com React.cache() + requireStaff()
    ├── brand.ts                        # Identidade white-label via variáveis de ambiente
    ├── constants.ts                    # UFs, sanitizeRedirectPath, evaluateScreeningAnswers
    ├── email.ts                        # Envio SMTP, escapeHtml e geração de convite .ics
    ├── rate-limit.ts                   # Rate limiting in-memory com eviction de buckets expirados
    ├── audit.ts                        # Registro padronizado em audit_logs
    └── supabase/                       # Clientes browser, server SSR e admin (service role)

    └── rag/
        ├── pdf-extract.ts              # Extração segura de texto de PDFs (FlateDecode + anti-zip-bomb)
        ├── engine.ts                   # Motor Hybrid RAG PT-BR (taxonomia saúde, chunker, afinidade, copiloto)
        └── gemini-provider.ts          # Integração opcional @google/genai (Gemini 4 Hydrogen + Embedding 001)

supabase/
├── migrations/
│   ├── 20261210000001_initial_schema.sql         # Tabelas base, enums, RLS e bucket resumes
│   ├── 20261210000002_enterprise_features.sql    # Scorecards, entrevistas, company_settings, audit_logs
│   ├── 20261210000003_offers_feedback_talentpool.sql # Propostas digitais, feedback e auth_user_id do candidato
│   ├── 20261211000001_performance_indexes.sql    # Índices compostos para escala de queries
│   └── 20261212000001_rag_hybrid_search_and_sla.sql # pgvector HNSW, FTS PT-BR, RPC RRF e SLA por etapa
├── bootstrap-prod.sql                  # Carga inicial limpa de produção (13 áreas + settings)
└── seed.sql                            # Massa de demonstração local
```

---

## 3. Modelo de Segurança (Defesa em Profundidade)

### 3.1 Autenticação e RBAC
- **Candidatos**: autenticados no Supabase Auth (`auth.users`) sem privilégios administrativos (`app_metadata.role` ausente ou `candidate`). Contas de RH são isoladas da área do candidato (redirecionamento para `/admin`) para evitar colisão de identidade.
- **Equipe de RH (`recruiter` e `admin`)**: validados em duas camadas:
  1. `app_metadata.role` no JWT do Supabase Auth (imutável pelo cliente).
  2. Registro ativo (`is_active = true`) na tabela `public.profiles`.
- **Ações exclusivas de `admin`**: gestão de usuários, departamentos, exclusão definitiva de vagas/dados LGPD, exportação de dados pessoais e edição de configurações white-label.

### 3.2 Row Level Security (RLS) e Storage Privado
- Todas as tabelas no schema `public` possuem RLS habilitado e validado via `supabase db advisors` (`0` alertas).
- O bucket `resumes` é **privado**: currículos PDF só são acessados por meio de **Signed URLs** de curta duração geradas no servidor após checagem de permissão (`admin`/`recruiter` ou titular autenticado da conta).

### 3.3 Proteções de Aplicação
| Vetor de Risco | Controle Implementado |
|---|---|
| Sequestro de conta / PII | Cadastro de candidato exige verificação de e-mail se já existir candidato prévio sem conta; candidaturas públicas checam duplicidade antes de atualizar dados ou subir PDF |
| Bypass de busca por protocolo | Validação estrita de e-mail com Zod + igualdade exata (`.eq`), eliminando wildcards `ILIKE` |
| CSV Formula Injection (CWE-1236) | `csvSafeCell()` neutraliza células iniciadas por `=`, `+`, `-`, `@`, `\t`, `\r` |
| XSS em JSON-LD / E-mails / Links | Escapamento de `<` (`\u003c`) em `<script type="application/ld+json">`, `escapeHtml()` em templates SMTP e `isSafeHttpUrl()` em links externos |
| ICS Header/CRLF Injection | Remoção de `\r` e escape RFC 5545 em `escapeIcs()` |
| Open Redirect | `sanitizeRedirectPath()` aceita apenas caminhos relativos internos seguros |
| Abuso / Brute-force em APIs públicas | Rate limiting em candidaturas, rastreamento, propostas e solicitações LGPD |

---

## 4. Ciclo de Vida LGPD

1. **Coleta com base legal explícita**: aceite registrado em `candidates.lgpd_consent_at` com validade padrão de retenção (`lgpd_retention_until`).
2. **Direitos do Titular (`/lgpd` ou `/candidato`)**: criação de protocolo auditável para `export` ou `delete`.
3. **Execução pelo Admin (`/api/admin/lgpd/[id]`)**:
   - **Exportação**: gera dossiê JSON estruturado com dados cadastrais, candidaturas e feedbacks.
   - **Exclusão / Anonimização**: remove arquivos PDF no Storage, anonimiza identificadores pessoais (`candidates`, `applications`, `job_offers`), limpa `auth_user_id`, exclui conta do candidato no Supabase Auth (preservando contas staff) e registra evento em `audit_logs`.

---

## 5. Motor Hybrid RAG & Governança de IA (LGPD Art. 20)

- **Extração & Indexação (`src/lib/rag/pdf-extract.ts` + `Migration v5`)**: extrai texto de currículos PDF no servidor sem binários nativos (protegido contra zip-bombs e PDFs escaneados), alimenta o `tsvector` em português (`extensions.unaccent` + índice GIN) e, quando `GEMINI_API_KEY` está configurada, gera vetores `768d` via `gemini-embedding-001` armazenados em `pgvector` com índice **HNSW cosine**.
- **Busca Semântica Híbrida (`public.hybrid_search_talents`)**: função RPC com `SECURITY INVOKER` (respeitando integralmente o RLS) que combina Full-Text Search PT-BR e similaridade vetorial via **Reciprocal Rank Fusion (RRF)**, somada à expansão de sinônimos do domínio de distribuidora de saúde (ANVISA, WMS, FEFO, RCA, WinThor, ERP).
- **Decisão Sempre Humana**: o Copiloto RAG nunca reprova ou aprova candidatos automaticamente; todas as pontuações exibem citações literais das evidências recuperadas (`[perfil]`, `[curriculo]`, `[triagem]`, `[localizacao]`) e são registradas em `audit_logs`.

---

## 6. Escalabilidade e Próxima Evolução

- **Índices compostos** (`Migration v4`) cobrem filtros críticos de vagas publicadas, funil do Kanban, consultas por candidato e vencimento LGPD.
- **Healthcheck dedicado (`/api/health`)** valida conectividade real com o banco de dados e informa latência em milissegundos, integrado ao `HEALTHCHECK` do `Dockerfile`.
- **Evolução para multi-instância (Phase 2)**: ao escalar para múltiplos containers atrás de um load balancer, substituir o rate limiter in-memory (`src/lib/rate-limit.ts`) por **Redis/Upstash** distribuído.

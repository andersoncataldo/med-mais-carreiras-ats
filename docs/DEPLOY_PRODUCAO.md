# Guia de Deploy em Produção — Med Mais Saúde Carreiras & ATS

Este guia cobre o passo a passo para colocar a plataforma no ar usando o **Supabase oficial da empresa** e o servidor Docker da empresa (ou cloud compatível com Docker).

---

## 1. Preparar o Supabase de Produção

1. Crie um **projeto dedicado** no Supabase da empresa para isolar os dados pessoais de candidatos (LGPD).
2. Vincule o projeto localmente e aplique **apenas as migrations** (sem rodar o `seed.sql` de testes):
   ```bash
   npx supabase link --project-ref <SEU_PROJECT_REF>
   npx supabase db push
   ```
3. Execute o arquivo [`supabase/bootstrap-prod.sql`](../supabase/bootstrap-prod.sql) no SQL Editor do Supabase para popular **somente as 13 áreas reais** da distribuidora e as configurações iniciais (sem candidatos fictícios).
4. Em **Authentication → URL Configuration**, defina:
   * **Site URL:** `https://carreiras.dmmsaude.com`
   * **Redirect URLs:** `https://carreiras.dmmsaude.com/**`
5. Crie o **primeiro usuário Administrador** no painel do Supabase (ou via SQL/API) garantindo `app_metadata`:
   ```json
   { "role": "admin" }
   ```
   E insira o registro correspondente na tabela `public.profiles` (`role = 'admin'`, `is_active = true`). Depois disso, todos os próximos recrutadores e admins podem ser criados direto pela interface `/admin/administracao`.

---

## 2. Configurar Variáveis de Produção (`.env.production`)

Crie `.env.production` no servidor (nunca faça commit deste arquivo):

```env
NEXT_PUBLIC_SUPABASE_URL=https://<SEU_PROJECT_REF>.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<SUA_PUBLISHABLE_KEY>
SUPABASE_SECRET_KEY=<SUA_SECRET_KEY>

NEXT_PUBLIC_APP_URL=https://carreiras.dmmsaude.com

# OBRIGATÓRIO em produção:
NEXT_PUBLIC_ENABLE_DEV_LOGIN=false
# Defina "true" se quiser obrigar login/cadastro do candidato antes de aplicar:
NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN=false

# SMTP Corporativo (Microsoft 365, Google Workspace, Amazon SES ou Resend)
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=carreiras@dmmsaude.com.br
SMTP_PASS=<SENHA_DE_APP_SMTP>
SMTP_FROM="Med Mais Saúde Carreiras <carreiras@dmmsaude.com.br>"

# Identidade corporativa
NEXT_PUBLIC_COMPANY_NAME="Med Mais Saúde"
NEXT_PUBLIC_COMPANY_LEGAL_NAME="Med Mais Saúde Ltda"
NEXT_PUBLIC_COMPANY_EYEBROW="DISTRIBUIDORA MAIS SAÚDE"
NEXT_PUBLIC_COMPANY_GROUP="Grupo Mais"
NEXT_PUBLIC_COMPANY_CNPJ="29.011.429/0001-66"
NEXT_PUBLIC_COMPANY_DOMAIN="dmmsaude.com.br"
NEXT_PUBLIC_COMPANY_PRIVACY_EMAIL="lgpd@dmmsaude.com.br"
NEXT_PUBLIC_COMPANY_LOGO_PATH="/logo-med-mais.svg"
NEXT_PUBLIC_COMPANY_PRIMARY_CITY="Goiânia - GO"
```

> **Lembrete:** substitua `public/logo-med-mais.svg` pela logo oficial da empresa (ou aponte `NEXT_PUBLIC_COMPANY_LOGO_PATH` para o arquivo PNG/SVG oficial em `/public`).

---

## 3. Subir no Servidor com Docker + HTTPS Automático (Caddy)

1. Aponte o registro DNS `A` de `carreiras.dmmsaude.com` para o IP público do servidor.
2. Copie `Caddyfile.example` para `Caddyfile` e confirme o domínio.
3. Suba os containers:
   ```bash
   docker compose -f docker-compose.prod.yml --env-file .env.production up --build -d
   ```
4. Verifique a saúde da aplicação:
   ```bash
   curl -i https://carreiras.dmmsaude.com/api/health
   ```
   Resposta esperada: HTTP `200` com `{"status":"ok","database":"connected",...}`.

---

## 4. Integração futura com a Central Grupo Mais (`central.dmmsaude.com`)

* Este ATS foi construído sobre os mesmos tokens visuais e estrutura de sidebar/topbar da Central.
* Caso a Central e o ATS compartilhem o mesmo provedor de autenticação / SSO no futuro, basta habilitar o provedor OAuth/OIDC no Supabase Auth e adicionar o link do ATS como novo módulo no dashboard da Central.

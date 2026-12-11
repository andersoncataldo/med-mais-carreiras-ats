# Multi-stage Dockerfile (Next.js standalone) para deploy em nuvem ou servidor da empresa
FROM node:22-alpine AS base

FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Variáveis NEXT_PUBLIC_* podem ser passadas como build args
ARG NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=placeholder
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG NEXT_PUBLIC_ENABLE_DEV_LOGIN=false
ARG NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN=false
ARG NEXT_PUBLIC_COMPANY_NAME="Med Mais Saúde"
ARG NEXT_PUBLIC_COMPANY_LEGAL_NAME="Med Mais Saúde Ltda"
ARG NEXT_PUBLIC_COMPANY_EYEBROW="DISTRIBUIDORA MAIS SAÚDE"
ARG NEXT_PUBLIC_COMPANY_GROUP="Grupo Mais"
ARG NEXT_PUBLIC_COMPANY_CNPJ="29.011.429/0001-66"

ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL
ENV NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL
ENV NEXT_PUBLIC_ENABLE_DEV_LOGIN=$NEXT_PUBLIC_ENABLE_DEV_LOGIN
ENV NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN=$NEXT_PUBLIC_REQUIRE_CANDIDATE_LOGIN
ENV NEXT_PUBLIC_COMPANY_NAME=$NEXT_PUBLIC_COMPANY_NAME
ENV NEXT_PUBLIC_COMPANY_LEGAL_NAME=$NEXT_PUBLIC_COMPANY_LEGAL_NAME
ENV NEXT_PUBLIC_COMPANY_EYEBROW=$NEXT_PUBLIC_COMPANY_EYEBROW
ENV NEXT_PUBLIC_COMPANY_GROUP=$NEXT_PUBLIC_COMPANY_GROUP
ENV NEXT_PUBLIC_COMPANY_CNPJ=$NEXT_PUBLIC_COMPANY_CNPJ

RUN npm run build

FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs && adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]

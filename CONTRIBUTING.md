# Guia de Contribuição

Obrigado pelo interesse em contribuir com o **Portal de Carreiras & ATS Open Source**! Este projeto foi desenhado para ser fácil de evoluir, seguro para uso corporativo (LGPD) e 100% white-label.

---

## Fluxo de Contribuição

1. Faça um fork do repositório e crie uma branch descritiva a partir de `main`:
   ```bash
   git checkout -b feat/nome-da-melhoria
   ```
2. Configure o ambiente local seguindo o [`README.md`](README.md) (`npm install`, `.env.local`, `npm run db:start`, `npm run dev`).
3. Desenvolva suas alterações mantendo o padrão visual **Central Grupo Mais** (tokens em `src/app/globals.css`, sem dependências pesadas desnecessárias).
4. Valide o banco de dados caso tenha criado uma nova migration:
   ```bash
   npm run db:reset
   npx supabase db advisors --local
   ```
5. Execute todos os checks de qualidade antes de commitar:
   ```bash
   npm run lint
   npm run typecheck
   npm test
   npm run build
   ```
6. Abra um Pull Request descrevendo claramente o problema resolvido, o impacto de segurança/LGPD (se houver) e evidências de teste.

---

## Padrões Técnicos Obrigatórios

### Segurança & Banco de Dados (Supabase)
- **RLS obrigatório**: toda nova tabela no schema `public` deve habilitar `ENABLE ROW LEVEL SECURITY` com políticas explícitas.
- **RBAC via `app_metadata`**: nunca confie em `user_metadata` para decisões de autorização (`admin` ou `recruiter`). Utilize sempre `getCurrentStaff()` / `requireStaff()` em `src/lib/auth.ts`.
- **Segredos**: nunca commite `.env.local`, `.env.production`, chaves reais, senhas ou dados reais de candidatos.
- **White-label**: evite strings fixas de empresa no código — utilize `brand` (`src/lib/brand.ts`) ou `company_settings` no banco.

### Código & Qualidade
- **TypeScript estrito**: sem `any` desnecessário e validação de payloads de API com **Zod**.
- **Testes automatizados**: adicione testes unitários em `tests/` (Vitest) para novas regras de negócio, validadores ou funções de segurança.
- **Commits semânticos**: prefira prefixos `feat:`, `fix:`, `security:`, `perf:`, `docs:`, `test:`, `refactor:`.

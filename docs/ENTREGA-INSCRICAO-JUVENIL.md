# Entrega — Inscrição juvenil, presença e prestação de contas

## Diagnóstico (FASE 1)

Arquitetura preservada:

- Frontend: `apps/web` (Vite + React) → Cloudflare Pages
- API: `apps/edge` (Hono + Neon) → Cloudflare Workers
- Schema/dev: `apps/api` (Prisma) + Neon PostgreSQL
- Mídia: R2 `liga-certa-logos` via `POST /api/upload` e `/api/public/upload`

## Migrations / schema

Arquivo: `apps/api/prisma/migrations/20261209140000_youth_registration/migration.sql`

Também aplicado em runtime por `ensureYouthSchema` no Worker (ALTER/CREATE idempotentes).

### Novas tabelas

| Tabela | Função |
|--------|--------|
| `categories` | Faixas etárias configuráveis por campeonato |
| `consent_records` | Aceite LGPD (participação + uso de imagem) com versão/texto |
| `attendances` | Presença diária (única por atleta/dia) |
| `audit_logs` | Auditoria administrativa |

### Extensões

- `championships`: logo, banner, limites (64/360), meta, idades, termos, cores, período de inscrição
- `teams`: responsável, CPF, contato, cidade, categoria, status
- `players`: nascimento, documento, responsável, foto, QR token, nº inscrição, status
- Papel `STAFF` (mesário)

## Rotas da API

### Públicas

- `GET /api/public/championships/:id/registration`
- `POST /api/public/championships/:id/register`
- `GET /api/public/comprovante/:token`
- `POST /api/public/upload`

### Autenticadas (org/admin/staff)

- `PATCH /api/championships/:id/youth-config`
- `GET /api/championships/:id/youth-dashboard`
- `GET/PATCH /api/championships/:id/registrations[/:playerId]`
- `GET /api/championships/:id/attendance/lookup`
- `POST /api/championships/:id/attendance`
- `GET /api/championships/:id/reports/athletes`
- `GET /api/championships/:id/reports/execution`
- `GET /api/championships/:id/consents`
- `GET /api/championships/:id/audit-logs`

## Telas

| Rota | Função |
|------|--------|
| `/inscricao/:id` | Inscrição pública mobile-first |
| `/comprovante/:token` | Comprovante + QR (sem CPF/RG) |
| `/championships/:id/config-juventude` | Limites, termos, categorias, visual |
| `/championships/:id/inscricoes` | Dashboard + aprovação |
| `/championships/:id/presenca` | Lookup QR/nome + presença |
| `/championships/:id/relatorios` | Exportação nominal + consolidado |

## Armazenamento de imagens

- Upload autenticado: `POST /api/upload` (`folder`: logos, championships, teams, athletes, matches)
- Upload inscrição: `POST /api/public/upload`
- Preferência WebP/PNG/JPEG, máx. 3MB
- Credenciais R2 só no Worker; frontend recebe URL pública do bucket
- Fotos de atletas marcadas `private=1` no metadata (acesso operacional; comprovante público não inclui documento)

## Relatórios

- Relação geral / por equipe / categoria / pendentes / incompletos / autorizações
- Consolidado de execução (inscritos, aprovados, presentes, % meta 360)
- Formatos: CSV (Excel), HTML/PDF imprimível
- Exportação de documentos só ADMIN/ORGANIZER (auditoria registrada)

## Variáveis de ambiente

Worker (`apps/edge`):

- `DATABASE_URL` (Neon)
- `JWT_SECRET`
- `PUBLIC_BASE_URL` (URL pública R2)
- Binding R2 `LOGOS`

Frontend build:

- `VITE_API_URL=https://liga-certa.luiz-felipe-aguiar.workers.dev/api`

## Testes

- `apps/edge/src/youth-age.test.ts` — cálculo de idade na data de referência (OK)
- `apps/edge` typecheck OK
- `apps/web` build OK

## Publicação

```bash
# Worker
cd apps/edge && npx wrangler deploy

# Pages
cd apps/web
VITE_API_URL=https://liga-certa.luiz-felipe-aguiar.workers.dev/api npm run build
npx wrangler pages deploy dist --project-name=liga-certa
```

O schema youth é criado/atualizado automaticamente no primeiro request após o deploy do Worker.

## Critério de aceite (fluxo)

1. Org cria campeonato (limites 64 / 360 / idades 9–15 padrão)
2. Configura logo, categorias, termos e abre inscrições
3. Responsável inscreve equipe + atletas em `/inscricao/:id` com aceites LGPD
4. Org aprova em Inscrições; comprovante QR em `/comprovante/:token`
5. Org/mesário registra presença em **Presença**: lê QR pela câmera, cola o token (ou link do comprovante) ou busca por nome/nº — com opção de check-in automático ao escanear
6. Org exporta relação nominal e consolidado

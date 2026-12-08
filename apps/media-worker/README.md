# @liga-certa/media-worker

Worker Cloudflare que recebe upload de logos de times e grava no bucket R2 `liga-certa-logos`.

## Endpoints

| Método | Caminho | Descrição |
|--------|---------|-----------|
| `OPTIONS` | `/*` | Preflight CORS |
| `GET` | `/health` | `{ "ok": true }` |
| `POST` | `/upload` | Multipart (`file`) ou corpo bruto `image/*` |
| `GET` | `/logos/:key` | Serve o objeto do R2 (fallback) |

Upload bem-sucedido responde `{ "key": "logos/<uuid>.<ext>", "url": "<PUBLIC_BASE_URL>/<key>" }`.

Limite: ~2 MB. `Content-Type` deve começar com `image/`.

## Pré-requisitos

- Conta Cloudflare com Wrangler autenticado (`npx wrangler login`)
- Bucket R2 `liga-certa-logos` (e domínio público de leitura, se for usar a URL `pub-…r2.dev`)

## Deploy

Na pasta deste pacote:

```bash
cd apps/media-worker
npm install
npx wrangler deploy
```

Ou a partir da raiz do monorepo:

```bash
npm install
npm run deploy -w @liga-certa/media-worker
```

## Secrets

Se `UPLOAD_TOKEN` estiver definido no Worker, o `POST /upload` exige:

```http
Authorization: Bearer <UPLOAD_TOKEN>
```

Configure o secret (não coloque no `wrangler.toml`):

```bash
cd apps/media-worker
npx wrangler secret put UPLOAD_TOKEN
```

Se o secret **não** for definido, o upload fica aberto (útil só em desenvolvimento).

## Variáveis

Definidas em `wrangler.toml`:

- `PUBLIC_BASE_URL` — base das URLs públicas dos logos
- Binding `LOGOS` → bucket R2 `liga-certa-logos`

## Desenvolvimento local

```bash
cd apps/media-worker
npx wrangler dev
```

Para testar upload com token local, use um `.dev.vars` (não versionado):

```env
UPLOAD_TOKEN=seu-token-local
```

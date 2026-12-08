# Deploy — Neon + Cloudflare

## No ar (produção)

| Serviço | URL |
|---------|-----|
| **Site** | https://liga-certa.pages.dev |
| **API** | https://liga-certa.luiz-felipe-aguiar.workers.dev/api |
| **Upload logos** | https://liga-certa.luiz-felipe-aguiar.workers.dev/api/upload |
| **Media worker** | https://liga-certa-media.luiz-felipe-aguiar.workers.dev |

Contas demo: `admin@ligacerta.app` / `org@ligacerta.app` / `time@ligacerta.app` — senha `admin123`

## Visão geral

| Camada | Serviço |
|--------|---------|
| Banco | **Neon** (PostgreSQL) |
| Logos dos times | **Cloudflare R2** (`liga-certa-logos`) |
| API + upload | **Cloudflare Worker** `liga-certa` (`apps/edge`) |
| Frontend | **Cloudflare Pages** `liga-certa` (`apps/web`) |
| API NestJS local | `apps/api` (dev) |
Domínio público dos logos (já habilitado):

`https://pub-e3b287d630ed4ff89e26a007f47741e1.r2.dev`

## 1. Neon

1. Crie um projeto em [console.neon.tech](https://console.neon.tech)
2. Copie a connection string (`postgresql://...?sslmode=require`)
3. Em `apps/api/.env`:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/neondb?sslmode=require"
JWT_SECRET="gere-uma-chave-forte"
```

4. Aplique o schema:

```bash
npm run db:migrate:deploy
npm run seed
```

## 2. Cloudflare R2

Bucket criado: `liga-certa-logos`  
Acesso público r2.dev habilitado.

Media Worker já publicado:

`https://liga-certa-media.luiz-felipe-aguiar.workers.dev`

Health: `/health` · Upload: `POST /upload` (multipart `file`)

```bash
cd apps/media-worker
npx wrangler secret put UPLOAD_TOKEN   # opcional
npx wrangler deploy
```

## 3. Frontend (Pages)

```bash
cd apps/web
# defina VITE_API_URL e VITE_MEDIA_URL no build
npx wrangler pages deploy dist --project-name=liga-certa
```

## 4. Contas demo (após seed)

| E-mail | Senha | Papel |
|--------|-------|-------|
| admin@ligacerta.app | admin123 | ADMIN |
| org@ligacerta.app | admin123 | ORGANIZER |
| time@ligacerta.app | admin123 | TEAM |

## 5. Funcionalidades cobertas

- Contas admin/organização e conta de time
- Cadastro de atletas e comissão (staff)
- Confrontos com seleção de equipes cadastradas
- Placar (incluir/editar) + tabela e artilharia
- Torneio liga / copa / grupos+mata-mata
- Súmulas por confronto
- Relatórios por rodada: HTML (imprimir/PDF), CSV/Excel, texto
- Upload de logos no R2

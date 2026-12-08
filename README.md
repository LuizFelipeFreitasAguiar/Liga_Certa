# Liga Certa

Sistema de gestão de campeonatos esportivos — mobile-first — com contas de organização e times, súmulas, relatórios e logos no Cloudflare R2.

## Stack

| Camada | Tecnologias |
|--------|-------------|
| **Frontend** | React, TypeScript, Vite, TailwindCSS, TanStack Query |
| **Backend** | NestJS, Prisma ORM, JWT |
| **Banco** | **PostgreSQL / Neon** |
| **Imagens** | **Cloudflare R2** (`liga-certa-logos`) |
| **Hospedagem alvo** | Neon + Cloudflare (Pages + Worker de mídia) |

## Estrutura

```
liga_certa/
├── apps/
│   ├── web/            # Frontend React
│   ├── api/            # Backend NestJS
│   └── media-worker/   # Worker Cloudflare (upload logos R2)
├── docs/
└── package.json
```

## Como iniciar

### Pré-requisitos

- Node.js 20+
- Docker (Postgres local) **ou** connection string Neon
- npm 10+

### 1. Instalar

```bash
npm install
npm run setup
```

### 2. Variáveis de ambiente

`apps/api/.env`:

```env
DATABASE_URL="postgresql://liga:liga@localhost:5432/liga_certa?schema=public"
JWT_SECRET="sua-chave-secreta-forte"
JWT_EXPIRES_IN="7d"
PORT=3000
R2_PUBLIC_BASE_URL="https://pub-e3b287d630ed4ff89e26a007f47741e1.r2.dev"
```

Para Neon, use a URL com `?sslmode=require`.

`apps/web/.env`:

```env
VITE_API_URL=http://localhost:3000/api
VITE_MEDIA_URL=http://localhost:8787
```

### 3. Banco

```bash
# Postgres local via Docker
npm run db:setup -- --docker

# ou só migrations (Neon / Postgres já no ar)
npm run db:migrate:deploy
npm run seed
```

### 4. Subir

```bash
npm run dev:api
npm run dev:web
# opcional: npm run dev:media
```

- Web: http://localhost:5173  
- API: http://localhost:3000/api

### Contas demo (após seed)

| E-mail | Senha | Papel |
|--------|-------|-------|
| admin@ligacerta.app | admin123 | Admin |
| org@ligacerta.app | admin123 | Organização |
| time@ligacerta.app | admin123 | Time |

## Funcionalidades

- Lista de atletas, confrontos e comissão técnica
- Conta de time (cadastro de atletas/comissão) e conta admin/organização (placares, súmulas)
- Criação de torneio: **liga**, **copa** ou **grupos + mata-mata**
- Seleção de equipes cadastradas ao criar partida
- Incluir/editar placares, tabela e artilharia
- Súmulas por confronto
- Relatórios por rodada: HTML/imprimir/PDF, CSV/Excel, texto
- Logos dos times no Cloudflare R2

## Deploy

Veja [docs/DEPLOY-NEON-CLOUDFLARE.md](docs/DEPLOY-NEON-CLOUDFLARE.md).

## Licença

Proprietário — Heverton Guimarães / Luiz Felipe Freitas Aguiar

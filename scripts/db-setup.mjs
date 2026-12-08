/**
 * Garante Postgres e aplica o schema (Prisma migrations).
 *
 * Uso:
 *   npm run db:setup
 *   npm run db:setup -- --docker   # sobe Postgres via docker compose
 *
 * Requer DATABASE_URL em apps/api/.env (Neon ou local).
 */
import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const API_DIR = join(ROOT, 'apps', 'api');

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;

  const envPath = join(API_DIR, '.env');
  if (!existsSync(envPath)) {
    console.error('\n❌ DATABASE_URL não encontrada.');
    console.error('   Crie apps/api/.env a partir de apps/api/.env.example\n');
    process.exit(1);
  }

  const match = readFileSync(envPath, 'utf8').match(/^\s*DATABASE_URL\s*=\s*["']?([^"'\n]+)["']?\s*$/m);
  if (!match) {
    console.error('\n❌ DATABASE_URL ausente em apps/api/.env\n');
    process.exit(1);
  }

  return match[1].trim();
}

function parseDatabaseUrl(rawUrl) {
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    console.error('\n❌ DATABASE_URL inválida:', rawUrl, '\n');
    process.exit(1);
  }

  if (!['postgresql:', 'postgres:'].includes(url.protocol)) {
    console.error('\n❌ DATABASE_URL deve usar postgresql:// (Neon ou Postgres local)\n');
    process.exit(1);
  }

  return {
    host: url.hostname || 'localhost',
    port: url.port ? Number(url.port) : 5432,
    user: decodeURIComponent(url.username || 'liga'),
    password: decodeURIComponent(url.password || 'liga'),
    database: url.pathname.replace(/^\//, '').split('?')[0] || 'liga_certa',
  };
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    ...options,
  });

  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

function runCapture(command, args, options = {}) {
  return spawnSync(command, args, {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    ...options,
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function startDockerPostgres() {
  console.log('🐳 Subindo Postgres via docker compose...');
  run('docker', ['compose', 'up', '-d', 'postgres'], { cwd: ROOT });
  console.log('⏳ Aguardando Postgres ficar pronto...');

  for (let attempt = 1; attempt <= 30; attempt++) {
    const ping = runCapture('docker', [
      'compose',
      'exec',
      '-T',
      'postgres',
      'pg_isready',
      '-U',
      'liga',
      '-d',
      'liga_certa',
    ], { cwd: ROOT });

    if (ping.status === 0) {
      console.log('   Postgres pronto.\n');
      return;
    }

    await sleep(2000);
  }

  console.error('\n❌ Postgres não respondeu a tempo. Verifique: docker compose logs postgres\n');
  process.exit(1);
}

function applySchema() {
  console.log('🔄 Gerando Prisma Client...');
  run('npx', ['prisma', 'generate'], { cwd: API_DIR, env: process.env });

  console.log('🔄 Aplicando migrations (schema)...');
  run('npx', ['prisma', 'migrate', 'deploy'], { cwd: API_DIR, env: process.env });

  console.log('\n✅ Banco e schema prontos.');
  console.log(`   Database: ${process.env.DATABASE_URL?.replace(/:([^:@/]+)@/, ':***@') ?? '(apps/api/.env)'}`);
  console.log('   Próximo passo: npm run seed && npm run dev:api\n');
}

async function main() {
  const useDocker = process.argv.includes('--docker');

  if (useDocker) {
    await startDockerPostgres();
  }

  const databaseUrl = loadDatabaseUrl();
  parseDatabaseUrl(databaseUrl);
  process.env.DATABASE_URL = databaseUrl;
  applySchema();
}

main().catch((err) => {
  console.error('❌ Erro:', err.message);
  process.exit(1);
});

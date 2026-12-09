import type { Hono } from 'hono';
import type { AuthUser } from './auth';
import type { Env } from './env';
import type { Sql } from './db';

type Vars = { user: AuthUser; sql: Sql };
type App = Hono<{ Bindings: Env; Variables: Vars }>;

function uuid() {
  return crypto.randomUUID();
}

function randomToken(bytes = 24) {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Parse YYYY-MM-DD as calendar date (no TZ shift). */
function parseDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

/** Age in full years on referenceDate (both YYYY-MM-DD). */
export function ageOnReference(birthDate: string, referenceDate: string): number {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [ry, rm, rd] = referenceDate.split('-').map(Number);
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age;
}

function onlyDigits(v: string) {
  return String(v || '').replace(/\D/g, '');
}

function maskCpf(cpf: string) {
  const d = onlyDigits(cpf);
  if (d.length !== 11) return '***';
  return `***.***.***-${d.slice(-2)}`;
}

function isOrg(user: AuthUser) {
  return user.role === 'ADMIN' || user.role === 'ORGANIZER';
}

function canOperate(user: AuthUser) {
  return isOrg(user) || user.role === 'STAFF';
}

function canExportPersonal(user: AuthUser) {
  return isOrg(user);
}

async function championshipOwnedBy(db: Sql, user: AuthUser, championshipId: string) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'STAFF') {
    // STAFF: acesso operacional a campeonatos ativos (mesário)
    const rows = await db`
      select id from championships where id = ${championshipId} and deleted_at is null limit 1
    `;
    return rows.length > 0;
  }
  const rows = await db`
    select id from championships
    where id = ${championshipId} and owner_id = ${user.userId} and deleted_at is null
    limit 1
  `;
  return rows.length > 0;
}

async function assertChampAccess(db: Sql, user: AuthUser, championshipId: string) {
  if (await championshipOwnedBy(db, user, championshipId)) return null;
  return { message: 'Sem permissão para este campeonato.' };
}

function mapChampionship(r: Record<string, unknown>, opts?: { public?: boolean }) {
  const base = {
    id: r.id,
    name: r.name,
    season: r.season,
    description: r.description ?? null,
    logoUrl: r.logo_url ?? null,
    bannerUrl: r.banner_url ?? null,
    location: r.location ?? null,
    status: r.status,
    format: r.format,
    groupCount: r.group_count,
    startDate: r.start_date,
    endDate: r.end_date,
    registrationStart: r.registration_start ?? null,
    registrationEnd: r.registration_end ?? null,
    maxTeams: Number(r.max_teams ?? 64),
    athleteGoal: Number(r.athlete_goal ?? 360),
    maxAthletes: Number(r.max_athletes ?? 360),
    maxAthletesPerTeam: Number(r.max_athletes_per_team ?? 20),
    ageMin: Number(r.age_min ?? 9),
    ageMax: Number(r.age_max ?? 15),
    ageReferenceDate: r.age_reference_date ?? null,
    termsVersion: r.terms_version ?? 'v1',
    primaryColor: r.primary_color ?? null,
    secondaryColor: r.secondary_color ?? null,
    registrationsOpen: Boolean(r.registrations_open),
  };
  if (opts?.public) {
    return {
      ...base,
      regulation: r.regulation ?? null,
      termsParticipation: r.terms_participation ?? null,
      termsImageUse: r.terms_image_use ?? null,
    };
  }
  return {
    ...base,
    regulation: r.regulation ?? null,
    termsParticipation: r.terms_participation ?? null,
    termsImageUse: r.terms_image_use ?? null,
  };
}

async function writeAudit(
  db: Sql,
  opts: {
    userId?: string | null;
    championshipId?: string | null;
    entityType: string;
    entityId: string;
    action: string;
    changes?: unknown;
  },
) {
  const now = new Date().toISOString();
  await db`
    insert into audit_logs (id, user_id, championship_id, entity_type, entity_id, action, changes_json, created_at)
    values (
      ${uuid()},
      ${opts.userId ?? null},
      ${opts.championshipId ?? null},
      ${opts.entityType},
      ${opts.entityId},
      ${opts.action},
      ${opts.changes ? JSON.stringify(opts.changes) : null},
      ${now}
    )
  `.catch(() => undefined);
}

export async function ensureYouthSchema(db: Sql) {
  await db`ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'STAFF'`.catch(() => undefined);

  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS logo_url VARCHAR(500)`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS description TEXT`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS location VARCHAR(300)`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS regulation TEXT`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS registration_start DATE`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS registration_end DATE`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_teams INT DEFAULT 64`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS athlete_goal INT DEFAULT 360`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_athletes INT DEFAULT 360`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS max_athletes_per_team INT DEFAULT 20`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_min INT DEFAULT 9`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_max INT DEFAULT 15`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS age_reference_date DATE`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_participation TEXT`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_image_use TEXT`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS terms_version VARCHAR(40) DEFAULT 'v1'`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS primary_color VARCHAR(20)`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS secondary_color VARCHAR(20)`.catch(() => undefined);
  await db`ALTER TABLE championships ADD COLUMN IF NOT EXISTS registrations_open BOOLEAN DEFAULT false`.catch(() => undefined);

  await db`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      championship_id TEXT NOT NULL,
      name VARCHAR(120) NOT NULL,
      age_min INT NOT NULL,
      age_max INT NOT NULL,
      max_slots INT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    )
  `.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS categories_championship_id_idx ON categories (championship_id)`.catch(() => undefined);

  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS responsible_name VARCHAR(200)`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS responsible_cpf VARCHAR(14)`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS phone VARCHAR(30)`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS email VARCHAR(255)`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS city VARCHAR(120)`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS category_id TEXT`.catch(() => undefined);
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS registration_status VARCHAR(30) DEFAULT 'PENDING'`.catch(() => undefined);

  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS birth_date DATE`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS document_type VARCHAR(10)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS document_number VARCHAR(30)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_name VARCHAR(200)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_cpf VARCHAR(14)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_phone VARCHAR(30)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS guardian_email VARCHAR(255)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS category_id TEXT`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS championship_id TEXT`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS registration_number VARCHAR(40)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS registration_status VARCHAR(30) DEFAULT 'PENDING'`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS qr_token VARCHAR(64)`.catch(() => undefined);
  await db`ALTER TABLE players ADD COLUMN IF NOT EXISTS age_at_reference INT`.catch(() => undefined);
  await db`ALTER TABLE players ALTER COLUMN number SET DEFAULT 0`.catch(() => undefined);
  await db`CREATE UNIQUE INDEX IF NOT EXISTS players_qr_token_uidx ON players (qr_token) WHERE qr_token IS NOT NULL AND deleted_at IS NULL`.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS players_championship_id_idx ON players (championship_id)`.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS players_document_number_idx ON players (document_number)`.catch(() => undefined);

  await db`
    CREATE TABLE IF NOT EXISTS consent_records (
      id TEXT PRIMARY KEY,
      championship_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      team_id TEXT,
      guardian_name VARCHAR(200) NOT NULL,
      guardian_cpf VARCHAR(14) NOT NULL,
      term_type VARCHAR(40) NOT NULL,
      term_version VARCHAR(40) NOT NULL,
      term_text TEXT NOT NULL,
      accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ip_address VARCHAR(64),
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    )
  `.catch(() => undefined);

  await db`
    CREATE TABLE IF NOT EXISTS attendances (
      id TEXT PRIMARY KEY,
      championship_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      attendance_date DATE NOT NULL,
      recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      recorded_by TEXT,
      note TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ,
      UNIQUE (player_id, attendance_date)
    )
  `.catch(() => undefined);

  await db`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      championship_id TEXT,
      entity_type VARCHAR(60) NOT NULL,
      entity_id TEXT NOT NULL,
      action VARCHAR(60) NOT NULL,
      changes_json JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `.catch(() => undefined);
}

/** Rotas públicas — registrar ANTES do authMiddleware. */
export function registerPublicYouthRoutes(youth: App) {
  // ---- Public: inscrição page data ----
  youth.get('/public/championships/:id/registration', async (c) => {
    const db = c.get('sql');
    const id = c.req.param('id');
    const rows = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
    if (!rows.length) return c.json({ message: 'Campeonato não encontrado' }, 404);
    const ch = rows[0];
    const categories = await db`
      select id, name, age_min, age_max, max_slots
      from categories
      where championship_id = ${id} and deleted_at is null
      order by age_min asc, name asc
    `;
    const [athleteCount] = await db`
      select count(*)::int as c from players
      where championship_id = ${id} and deleted_at is null
        and coalesce(registration_status, 'PENDING') <> 'REJECTED'
    `;
    const [teamCount] = await db`
      select count(*)::int as c from teams
      where championship_id = ${id} and deleted_at is null
    `;
    const maxAthletes = Number(ch.max_athletes ?? 360);
    const maxTeams = Number(ch.max_teams ?? 64);
    const athletes = Number(athleteCount?.c || 0);
    const teams = Number(teamCount?.c || 0);
    const today = new Date().toISOString().slice(0, 10);
    const regStart = ch.registration_start ? String(ch.registration_start).slice(0, 10) : null;
    const regEnd = ch.registration_end ? String(ch.registration_end).slice(0, 10) : null;
    const withinPeriod =
      (!regStart || today >= regStart) && (!regEnd || today <= regEnd);
    const open =
      Boolean(ch.registrations_open) &&
      withinPeriod &&
      athletes < maxAthletes &&
      teams < maxTeams;

    return c.json({
      championship: mapChampionship(ch, { public: true }),
      categories: categories.map((cat) => ({
        id: cat.id,
        name: cat.name,
        ageMin: cat.age_min,
        ageMax: cat.age_max,
        maxSlots: cat.max_slots,
      })),
      stats: {
        athletes,
        teams,
        maxAthletes,
        maxTeams,
        athleteGoal: Number(ch.athlete_goal ?? 360),
        slotsRemaining: Math.max(0, maxAthletes - athletes),
      },
      registrationOpen: open,
      closedReason: open
        ? null
        : !ch.registrations_open
          ? 'Inscrições não estão abertas.'
          : !withinPeriod
            ? 'Fora do período de inscrições.'
            : athletes >= maxAthletes
              ? 'Meta/limite de atletas atingido.'
              : teams >= maxTeams
                ? 'Limite de equipes atingido.'
                : 'Inscrições encerradas.',
    });
  });

  youth.get('/public/comprovante/:token', async (c) => {
    const db = c.get('sql');
    const token = c.req.param('token');
    const rows = await db`
      select p.id, p.name, p.registration_number, p.registration_status, p.qr_token,
             p.category_id, t.name as team_name, t.shield_url,
             ch.id as championship_id, ch.name as championship_name, ch.logo_url, ch.banner_url,
             ch.primary_color, ch.secondary_color,
             cat.name as category_name
      from players p
      join teams t on t.id = p.team_id
      left join championships ch on ch.id = p.championship_id
      left join categories cat on cat.id = p.category_id
      where p.qr_token = ${token} and p.deleted_at is null
      limit 1
    `;
    if (!rows.length) return c.json({ message: 'Comprovante não encontrado' }, 404);
    const r = rows[0];
    return c.json({
      athleteName: r.name,
      teamName: r.team_name,
      teamShieldUrl: r.shield_url,
      categoryName: r.category_name,
      registrationNumber: r.registration_number,
      status: r.registration_status,
      qrToken: r.qr_token,
      championship: {
        id: r.championship_id,
        name: r.championship_name,
        logoUrl: r.logo_url,
        bannerUrl: r.banner_url,
        primaryColor: r.primary_color,
        secondaryColor: r.secondary_color,
      },
      // Nunca expor CPF/RG no comprovante público
    });
  });

  type AthleteInput = {
    name: string;
    birthDate: string;
    documentType: 'CPF' | 'RG';
    documentNumber: string;
    photoUrl?: string;
    guardianName: string;
    guardianCpf: string;
    guardianPhone: string;
    guardianEmail?: string;
    number?: number;
    position?: string;
  };

  youth.post('/public/championships/:id/register', async (c) => {
    const db = c.get('sql');
    const championshipId = c.req.param('id');
    const body = await c.req.json<{
      team: {
        name: string;
        shortName?: string;
        shieldUrl?: string;
        responsibleName: string;
        responsibleCpf: string;
        phone: string;
        email: string;
        city: string;
        categoryId?: string;
      };
      athletes: AthleteInput[];
      acceptParticipation: boolean;
      acceptImageUse: boolean;
    }>();

    const champs = await db`select * from championships where id = ${championshipId} and deleted_at is null limit 1`;
    if (!champs.length) return c.json({ message: 'Campeonato não encontrado' }, 404);
    const ch = champs[0];

    if (!body.acceptParticipation || !body.acceptImageUse) {
      return c.json({ message: 'É obrigatório aceitar os termos de participação e uso de imagem.' }, 400);
    }
    if (!body.team?.name?.trim()) return c.json({ message: 'Nome da equipe é obrigatório.' }, 400);
    if (!body.team.responsibleName?.trim() || !onlyDigits(body.team.responsibleCpf)) {
      return c.json({ message: 'Dados do responsável da equipe incompletos.' }, 400);
    }
    if (!Array.isArray(body.athletes) || body.athletes.length === 0) {
      return c.json({ message: 'Informe ao menos um atleta.' }, 400);
    }

    const maxAthletes = Number(ch.max_athletes ?? 360);
    const maxTeams = Number(ch.max_teams ?? 64);
    const maxPerTeam = Number(ch.max_athletes_per_team ?? 20);
    const ageMin = Number(ch.age_min ?? 9);
    const ageMax = Number(ch.age_max ?? 15);
    const refDate =
      parseDateOnly(ch.age_reference_date ? String(ch.age_reference_date) : null) ||
      parseDateOnly(ch.start_date ? String(ch.start_date) : null) ||
      new Date().toISOString().slice(0, 10);

    const today = new Date().toISOString().slice(0, 10);
    const regStart = ch.registration_start ? String(ch.registration_start).slice(0, 10) : null;
    const regEnd = ch.registration_end ? String(ch.registration_end).slice(0, 10) : null;
    if (!ch.registrations_open) return c.json({ message: 'Inscrições não estão abertas.' }, 403);
    if ((regStart && today < regStart) || (regEnd && today > regEnd)) {
      return c.json({ message: 'Fora do período de inscrições.' }, 403);
    }
    if (body.athletes.length > maxPerTeam) {
      return c.json({ message: `Limite de ${maxPerTeam} atletas por equipe.` }, 400);
    }

    // Checagem de vagas (Neon HTTP não mantém lock de sessão entre queries)
    {
      const [athleteCount] = await db`
        select count(*)::int as c from players
        where championship_id = ${championshipId} and deleted_at is null
          and coalesce(registration_status, 'PENDING') <> 'REJECTED'
      `;
      const [teamCount] = await db`
        select count(*)::int as c from teams
        where championship_id = ${championshipId} and deleted_at is null
      `;
      const athletesNow = Number(athleteCount?.c || 0);
      const teamsNow = Number(teamCount?.c || 0);
      if (teamsNow >= maxTeams) {
        return c.json({ message: 'Limite de equipes atingido.', code: 'MAX_TEAMS' }, 403);
      }
      if (athletesNow + body.athletes.length > maxAthletes) {
        return c.json({
          message: `Vagas insuficientes. Restam ${Math.max(0, maxAthletes - athletesNow)} vagas.`,
          code: 'MAX_ATHLETES',
        }, 403);
      }

      const categories = await db`
        select * from categories where championship_id = ${championshipId} and deleted_at is null
      `;

      const pickCategory = (age: number, preferredId?: string) => {
        if (preferredId) {
          const pref = categories.find((x) => x.id === preferredId);
          if (pref && age >= Number(pref.age_min) && age <= Number(pref.age_max)) return pref;
        }
        return categories.find((x) => age >= Number(x.age_min) && age <= Number(x.age_max)) || null;
      };

      // Validar atletas + duplicidade
      const docsSeen = new Set<string>();
      const validated: Array<AthleteInput & { birth: string; age: number; categoryId: string | null; doc: string }> = [];
      for (const a of body.athletes) {
        if (!a.name?.trim()) return c.json({ message: 'Nome do atleta é obrigatório.' }, 400);
        const birth = parseDateOnly(a.birthDate);
        if (!birth) return c.json({ message: `Data de nascimento inválida: ${a.name}` }, 400);
        const age = ageOnReference(birth, refDate);
        if (age < ageMin || age > ageMax) {
          return c.json({
            message: `${a.name}: idade ${age} fora da faixa permitida (${ageMin}–${ageMax}) na data de referência.`,
          }, 400);
        }
        const docType = a.documentType === 'RG' ? 'RG' : 'CPF';
        const doc = onlyDigits(a.documentNumber);
        if (!doc || doc.length < 5) {
          return c.json({ message: `${a.name}: informe CPF ou RG válido.` }, 400);
        }
        if (!a.guardianName?.trim() || onlyDigits(a.guardianCpf).length < 11) {
          return c.json({ message: `${a.name}: dados do responsável legal incompletos.` }, 400);
        }
        if (!a.guardianPhone?.trim()) {
          return c.json({ message: `${a.name}: telefone do responsável é obrigatório.` }, 400);
        }
        const docKey = `${docType}:${doc}`;
        if (docsSeen.has(docKey)) {
          return c.json({ message: `Documento duplicado na inscrição: ${doc}` }, 409);
        }
        docsSeen.add(docKey);
        const dup = await db`
          select id from players
          where championship_id = ${championshipId}
            and deleted_at is null
            and document_number = ${doc}
            and coalesce(registration_status, 'PENDING') <> 'REJECTED'
          limit 1
        `;
        if (dup.length) {
          return c.json({ message: `Atleta já inscrito nesta competição (documento ${doc}).` }, 409);
        }
        const cat = pickCategory(age, body.team.categoryId || undefined);
        if (categories.length && !cat) {
          return c.json({ message: `${a.name}: não há categoria para idade ${age}.` }, 400);
        }
        if (cat?.max_slots != null) {
          const [used] = await db`
            select count(*)::int as c from players
            where championship_id = ${championshipId} and category_id = ${cat.id}
              and deleted_at is null and coalesce(registration_status, 'PENDING') <> 'REJECTED'
          `;
          if (Number(used?.c || 0) >= Number(cat.max_slots)) {
            return c.json({ message: `Vagas esgotadas na categoria ${cat.name}.` }, 403);
          }
        }
        validated.push({ ...a, birth, age, categoryId: cat ? String(cat.id) : null, doc });
      }

      const now = new Date().toISOString();
      const teamId = uuid();
      const shortName = (body.team.shortName || body.team.name).trim().slice(0, 10).toUpperCase();
      const teamCategoryId = body.team.categoryId || validated[0]?.categoryId || null;

      await db`
        insert into teams (
          id, name, short_name, shield_url, championship_id, category_id,
          responsible_name, responsible_cpf, phone, email, city, registration_status,
          created_at, updated_at
        ) values (
          ${teamId}, ${body.team.name.trim()}, ${shortName}, ${body.team.shieldUrl ?? null},
          ${championshipId}, ${teamCategoryId},
          ${body.team.responsibleName.trim()}, ${onlyDigits(body.team.responsibleCpf)},
          ${body.team.phone}, ${body.team.email}, ${body.team.city},
          'PENDING', ${now}, ${now}
        )
      `;

      // Standing para vincular time ao campeonato (padrão existente)
      await db`
        insert into standings (
          id, team_id, championship_id, played, wins, draws, losses,
          goals_for, goals_against, points, created_at, updated_at
        ) values (
          ${uuid()}, ${teamId}, ${championshipId}, 0, 0, 0, 0, 0, 0, 0, ${now}, ${now}
        )
      `.catch(() => undefined);

      const termsVersion = String(ch.terms_version || 'v1');
      const termsPart =
        String(ch.terms_participation || '') ||
        'Autorizo a participação do menor no campeonato, sob minha responsabilidade legal.';
      const termsImg =
        String(ch.terms_image_use || '') ||
        'Autorizo o uso de imagem do menor para fins de divulgação e prestação de contas do projeto esportivo, nos termos da LGPD (Lei 13.709/2018, art. 14).';
      const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || null;
      const ua = c.req.header('user-agent') || null;

      const createdAthletes: Array<{
        id: string;
        name: string;
        registrationNumber: string;
        qrToken: string;
        categoryId: string | null;
        age: number;
      }> = [];

      let seq = athletesNow;
      for (let i = 0; i < validated.length; i++) {
        const a = validated[i];
        seq += 1;
        const playerId = uuid();
        const qrToken = randomToken(24);
        const registrationNumber = `LC-${String(championshipId).slice(0, 4).toUpperCase()}-${String(seq).padStart(4, '0')}`;
        const number = a.number && a.number > 0 ? a.number : i + 1;

        await db`
          insert into players (
            id, name, number, position, photo_url, team_id, championship_id, category_id,
            birth_date, document_type, document_number,
            guardian_name, guardian_cpf, guardian_phone, guardian_email,
            registration_number, registration_status, qr_token, age_at_reference,
            created_at, updated_at
          ) values (
            ${playerId}, ${a.name.trim()}, ${number}, ${a.position || 'ATLETA'}, ${a.photoUrl ?? null},
            ${teamId}, ${championshipId}, ${a.categoryId},
            ${a.birth}, ${a.documentType}, ${a.doc},
            ${a.guardianName.trim()}, ${onlyDigits(a.guardianCpf)}, ${a.guardianPhone},
            ${a.guardianEmail ?? null},
            ${registrationNumber}, 'PENDING', ${qrToken}, ${a.age},
            ${now}, ${now}
          )
        `;

        for (const term of [
          { type: 'PARTICIPATION', text: termsPart },
          { type: 'IMAGE_USE', text: termsImg },
        ]) {
          await db`
            insert into consent_records (
              id, championship_id, player_id, team_id, guardian_name, guardian_cpf,
              term_type, term_version, term_text, accepted_at, ip_address, user_agent,
              created_at, updated_at
            ) values (
              ${uuid()}, ${championshipId}, ${playerId}, ${teamId},
              ${a.guardianName.trim()}, ${onlyDigits(a.guardianCpf)},
              ${term.type}, ${termsVersion}, ${term.text}, ${now}, ${ip}, ${ua},
              ${now}, ${now}
            )
          `;
        }

        createdAthletes.push({
          id: playerId,
          name: a.name.trim(),
          registrationNumber,
          qrToken,
          categoryId: a.categoryId,
          age: a.age,
        });
      }

      await writeAudit(db, {
        championshipId,
        entityType: 'team',
        entityId: teamId,
        action: 'PUBLIC_REGISTER',
        changes: { athletes: createdAthletes.length, teamName: body.team.name },
      });

      return c.json(
        {
          teamId,
          championshipId,
          athletes: createdAthletes.map((a) => ({
            id: a.id,
            name: a.name,
            registrationNumber: a.registrationNumber,
            qrToken: a.qrToken,
            comprovantePath: `/comprovante/${a.qrToken}`,
          })),
          message: 'Inscrição recebida. Aguarde aprovação da organização.',
        },
        201,
      );
    }
  });

  // Upload público autenticado por sessão de inscrição (sem JWT) — pasta athletes/
  youth.post('/public/upload', async (c) => {
    const form = await c.req.formData();
    const file = form.get('file');
    const folder = String(form.get('folder') || 'athletes');
    if (!file || typeof file === 'string') return c.json({ error: 'Arquivo obrigatório' }, 400);
    const blob = file as File;
    if (!blob.type.startsWith('image/')) return c.json({ error: 'Apenas imagens' }, 415);
    if (blob.size > 3 * 1024 * 1024) return c.json({ error: 'Arquivo maior que 3MB' }, 413);
    const allowed = ['athletes', 'teams', 'championships', 'matches'];
    const dir = allowed.includes(folder) ? folder : 'athletes';
    const ext = blob.type.includes('webp')
      ? 'webp'
      : blob.type.includes('png')
        ? 'png'
        : blob.type.includes('jpeg') || blob.type.includes('jpg')
          ? 'jpg'
          : null;
    if (!ext) return c.json({ error: 'Use WebP, PNG ou JPEG' }, 415);
    const key = `${dir}/${crypto.randomUUID()}.${ext}`;
    await c.env.LOGOS.put(key, await blob.arrayBuffer(), {
      httpMetadata: { contentType: blob.type },
      customMetadata: { private: dir === 'athletes' ? '1' : '0' },
    });
    const base = c.env.PUBLIC_BASE_URL.replace(/\/$/, '');
    // Fotos de atletas (menores): URL via API autenticada preferencial; pública só com token de objeto
    if (dir === 'athletes') {
      return c.json({ key, url: `${base}/${key}`, access: 'restricted' }, 201);
    }
    return c.json({ key, url: `${base}/${key}`, access: 'public' }, 201);
  });
}

/** Rotas autenticadas — registrar DEPOIS do authMiddleware. */
export function registerProtectedYouthRoutes(youth: App) {
  youth.patch('/championships/:id/youth-config', async (c) => {
    const user = c.get('user');
    if (!isOrg(user)) return c.json({ message: 'Acesso restrito à organização.' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const body = await c.req.json<Record<string, unknown>>();
    const now = new Date().toISOString();

    await db`
      update championships set
        description = coalesce(${(body.description as string) ?? null}, description),
        logo_url = coalesce(${(body.logoUrl as string) ?? null}, logo_url),
        banner_url = coalesce(${(body.bannerUrl as string) ?? null}, banner_url),
        location = coalesce(${(body.location as string) ?? null}, location),
        regulation = coalesce(${(body.regulation as string) ?? null}, regulation),
        registration_start = coalesce(${parseDateOnly(body.registrationStart as string) ?? null}, registration_start),
        registration_end = coalesce(${parseDateOnly(body.registrationEnd as string) ?? null}, registration_end),
        max_teams = coalesce(${body.maxTeams != null ? Number(body.maxTeams) : null}, max_teams),
        athlete_goal = coalesce(${body.athleteGoal != null ? Number(body.athleteGoal) : null}, athlete_goal),
        max_athletes = coalesce(${body.maxAthletes != null ? Number(body.maxAthletes) : null}, max_athletes),
        max_athletes_per_team = coalesce(${body.maxAthletesPerTeam != null ? Number(body.maxAthletesPerTeam) : null}, max_athletes_per_team),
        age_min = coalesce(${body.ageMin != null ? Number(body.ageMin) : null}, age_min),
        age_max = coalesce(${body.ageMax != null ? Number(body.ageMax) : null}, age_max),
        age_reference_date = coalesce(${parseDateOnly(body.ageReferenceDate as string) ?? null}, age_reference_date),
        terms_participation = coalesce(${(body.termsParticipation as string) ?? null}, terms_participation),
        terms_image_use = coalesce(${(body.termsImageUse as string) ?? null}, terms_image_use),
        terms_version = coalesce(${(body.termsVersion as string) ?? null}, terms_version),
        primary_color = coalesce(${(body.primaryColor as string) ?? null}, primary_color),
        secondary_color = coalesce(${(body.secondaryColor as string) ?? null}, secondary_color),
        registrations_open = coalesce(${typeof body.registrationsOpen === 'boolean' ? body.registrationsOpen : null}, registrations_open),
        updated_at = ${now}
      where id = ${id}
    `;

    if (Array.isArray(body.categories)) {
      for (const cat of body.categories as Array<{
        id?: string;
        name: string;
        ageMin: number;
        ageMax: number;
        maxSlots?: number | null;
        _delete?: boolean;
      }>) {
        if (cat._delete && cat.id) {
          await db`update categories set deleted_at = ${now}, updated_at = ${now} where id = ${cat.id} and championship_id = ${id}`;
          continue;
        }
        if (cat.id) {
          await db`
            update categories set
              name = ${cat.name},
              age_min = ${Number(cat.ageMin)},
              age_max = ${Number(cat.ageMax)},
              max_slots = ${cat.maxSlots ?? null},
              updated_at = ${now}
            where id = ${cat.id} and championship_id = ${id}
          `;
        } else if (cat.name) {
          await db`
            insert into categories (id, championship_id, name, age_min, age_max, max_slots, created_at, updated_at)
            values (${uuid()}, ${id}, ${cat.name}, ${Number(cat.ageMin)}, ${Number(cat.ageMax)}, ${cat.maxSlots ?? null}, ${now}, ${now})
          `;
        }
      }
    }

    await writeAudit(db, {
      userId: user.userId,
      championshipId: id,
      entityType: 'championship',
      entityId: id,
      action: 'YOUTH_CONFIG_UPDATE',
      changes: body,
    });

    const rows = await db`select * from championships where id = ${id} limit 1`;
    const categories = await db`
      select id, name, age_min, age_max, max_slots from categories
      where championship_id = ${id} and deleted_at is null order by age_min
    `;
    return c.json({
      ...mapChampionship(rows[0]),
      categories: categories.map((x) => ({
        id: x.id,
        name: x.name,
        ageMin: x.age_min,
        ageMax: x.age_max,
        maxSlots: x.max_slots,
      })),
    });
  });

  youth.get('/championships/:id/youth-dashboard', async (c) => {
    const user = c.get('user');
    if (!canOperate(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);

    const champs = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
    if (!champs.length) return c.json({ message: 'Não encontrado' }, 404);
    const ch = champs[0];

    const [teams] = await db`select count(*)::int as c from teams where championship_id = ${id} and deleted_at is null`;
    const [athletes] = await db`
      select count(*)::int as c from players
      where championship_id = ${id} and deleted_at is null and coalesce(registration_status,'PENDING') <> 'REJECTED'
    `;
    const [pending] = await db`
      select count(*)::int as c from players
      where championship_id = ${id} and deleted_at is null and coalesce(registration_status,'PENDING') = 'PENDING'
    `;
    const [approved] = await db`
      select count(*)::int as c from players
      where championship_id = ${id} and deleted_at is null and registration_status = 'APPROVED'
    `;
    const [incomplete] = await db`
      select count(*)::int as c from players
      where championship_id = ${id} and deleted_at is null
        and (
          birth_date is null or document_number is null or guardian_cpf is null
          or photo_url is null or coalesce(registration_status,'') = 'INCOMPLETE'
        )
    `;
    const [consentsPlayers] = await db`
      select count(distinct player_id)::int as c from consent_records
      where championship_id = ${id} and deleted_at is null and term_type = 'PARTICIPATION'
    `;
    const [attendances] = await db`
      select count(*)::int as c from attendances
      where championship_id = ${id} and deleted_at is null
    `;
    const byCategory = await db`
      select coalesce(cat.name, 'Sem categoria') as name, count(p.id)::int as c
      from players p
      left join categories cat on cat.id = p.category_id
      where p.championship_id = ${id} and p.deleted_at is null
        and coalesce(p.registration_status,'PENDING') <> 'REJECTED'
      group by cat.name
      order by c desc
    `;
    const byTeam = await db`
      select t.name, count(p.id)::int as c
      from teams t
      left join players p on p.team_id = t.id and p.deleted_at is null
        and coalesce(p.registration_status,'PENDING') <> 'REJECTED'
      where t.championship_id = ${id} and t.deleted_at is null
      group by t.id, t.name
      order by c desc
      limit 20
    `;
    const evolution = await db`
      select to_char(created_at::date, 'YYYY-MM-DD') as day, count(*)::int as c
      from players
      where championship_id = ${id} and deleted_at is null
      group by created_at::date
      order by day asc
    `;

    const athleteGoal = Number(ch.athlete_goal ?? 360);
    const maxAthletes = Number(ch.max_athletes ?? 360);
    const totalAthletes = Number(athletes?.c || 0);

    return c.json({
      totals: {
        teams: Number(teams?.c || 0),
        athletes: totalAthletes,
        athleteGoal,
        maxAthletes,
        maxTeams: Number(ch.max_teams ?? 64),
        percentGoal: athleteGoal ? Math.round((totalAthletes / athleteGoal) * 1000) / 10 : 0,
        slotsRemaining: Math.max(0, maxAthletes - totalAthletes),
        pending: Number(pending?.c || 0),
        approved: Number(approved?.c || 0),
        incomplete: Number(incomplete?.c || 0),
        withConsent: Number(consentsPlayers?.c || 0),
        pendingConsent: Math.max(0, totalAthletes - Number(consentsPlayers?.c || 0)),
        attendances: Number(attendances?.c || 0),
      },
      byCategory: byCategory.map((r) => ({ name: r.name, count: r.c })),
      byTeam: byTeam.map((r) => ({ name: r.name, count: r.c })),
      evolution: evolution.map((r) => ({ day: r.day, count: r.c })),
      registrationPublicPath: `/inscricao/${id}`,
    });
  });

  youth.get('/championships/:id/registrations', async (c) => {
    const user = c.get('user');
    if (!canOperate(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);

    const status = c.req.query('status');
    const teamId = c.req.query('teamId');
    const categoryId = c.req.query('categoryId');
    const q = (c.req.query('q') || '').trim();
    const page = Math.max(1, Number(c.req.query('page') || 1));
    const pageSize = Math.min(100, Math.max(1, Number(c.req.query('pageSize') || 20)));
    const offset = (page - 1) * pageSize;
    const includeDocs = canExportPersonal(user);

    const rows = await db`
      select p.*, t.name as team_name, cat.name as category_name,
        (select count(*)::int from consent_records cr
          where cr.player_id = p.id and cr.deleted_at is null) as consent_count
      from players p
      join teams t on t.id = p.team_id
      left join categories cat on cat.id = p.category_id
      where p.championship_id = ${id} and p.deleted_at is null
        and (${status ?? null}::text is null or p.registration_status = ${status ?? null})
        and (${teamId ?? null}::text is null or p.team_id = ${teamId ?? null})
        and (${categoryId ?? null}::text is null or p.category_id = ${categoryId ?? null})
        and (${q || null}::text is null or p.name ilike ${'%' + q + '%'} or p.registration_number ilike ${'%' + q + '%'})
      order by p.created_at desc
      limit ${pageSize} offset ${offset}
    `;
    const [total] = await db`
      select count(*)::int as c from players p
      where p.championship_id = ${id} and p.deleted_at is null
        and (${status ?? null}::text is null or p.registration_status = ${status ?? null})
        and (${teamId ?? null}::text is null or p.team_id = ${teamId ?? null})
        and (${categoryId ?? null}::text is null or p.category_id = ${categoryId ?? null})
        and (${q || null}::text is null or p.name ilike ${'%' + q + '%'} or p.registration_number ilike ${'%' + q + '%'})
    `;

    return c.json({
      data: rows.map((r) => ({
        id: r.id,
        name: r.name,
        teamId: r.team_id,
        teamName: r.team_name,
        categoryId: r.category_id,
        categoryName: r.category_name,
        birthDate: r.birth_date ? String(r.birth_date).slice(0, 10) : null,
        ageAtReference: r.age_at_reference,
        documentType: includeDocs ? r.document_type : null,
        documentNumber: includeDocs ? r.document_number : r.document_number ? '***' : null,
        guardianName: includeDocs ? r.guardian_name : r.guardian_name,
        guardianCpf: includeDocs ? r.guardian_cpf : r.guardian_cpf ? maskCpf(String(r.guardian_cpf)) : null,
        guardianPhone: includeDocs ? r.guardian_phone : null,
        photoUrl: r.photo_url,
        registrationNumber: r.registration_number,
        registrationStatus: r.registration_status,
        qrToken: r.qr_token,
        consentCount: r.consent_count,
      })),
      total: Number(total?.c || 0),
      page,
      pageSize,
    });
  });

  youth.patch('/championships/:id/registrations/:playerId', async (c) => {
    const user = c.get('user');
    if (!isOrg(user)) return c.json({ message: 'Apenas organização pode alterar inscrição.' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const playerId = c.req.param('playerId');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const body = await c.req.json<Record<string, unknown>>();
    const now = new Date().toISOString();

    const before = await db`
      select * from players where id = ${playerId} and championship_id = ${id} and deleted_at is null limit 1
    `;
    if (!before.length) return c.json({ message: 'Atleta não encontrado' }, 404);

    const birth = parseDateOnly(body.birthDate as string);
    let ageAtReference = before[0].age_at_reference as number | null;
    if (birth) {
      const ch = await db`select age_reference_date, start_date from championships where id = ${id} limit 1`;
      const ref =
        parseDateOnly(ch[0]?.age_reference_date ? String(ch[0].age_reference_date) : null) ||
        parseDateOnly(ch[0]?.start_date ? String(ch[0].start_date) : null) ||
        now.slice(0, 10);
      ageAtReference = ageOnReference(birth, ref);
    }

    await db`
      update players set
        name = coalesce(${(body.name as string) ?? null}, name),
        birth_date = coalesce(${birth}, birth_date),
        document_type = coalesce(${(body.documentType as string) ?? null}, document_type),
        document_number = coalesce(${body.documentNumber != null ? onlyDigits(String(body.documentNumber)) : null}, document_number),
        guardian_name = coalesce(${(body.guardianName as string) ?? null}, guardian_name),
        guardian_cpf = coalesce(${body.guardianCpf != null ? onlyDigits(String(body.guardianCpf)) : null}, guardian_cpf),
        guardian_phone = coalesce(${(body.guardianPhone as string) ?? null}, guardian_phone),
        guardian_email = coalesce(${(body.guardianEmail as string) ?? null}, guardian_email),
        category_id = coalesce(${(body.categoryId as string) ?? null}, category_id),
        photo_url = coalesce(${(body.photoUrl as string) ?? null}, photo_url),
        registration_status = coalesce(${(body.registrationStatus as string) ?? null}, registration_status),
        age_at_reference = coalesce(${ageAtReference}, age_at_reference),
        updated_at = ${now}
      where id = ${playerId}
    `;

    await writeAudit(db, {
      userId: user.userId,
      championshipId: id,
      entityType: 'player',
      entityId: playerId,
      action: 'REGISTRATION_UPDATE',
      changes: { before: before[0], patch: body },
    });

    return c.json({ ok: true });
  });

  // ---- Presença / QR ----
  youth.get('/championships/:id/attendance/lookup', async (c) => {
    const user = c.get('user');
    if (!canOperate(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);

    const token = c.req.query('token');
    const registrationNumber = c.req.query('registrationNumber');
    const name = (c.req.query('name') || '').trim();

    let rows: Record<string, unknown>[] = [];
    if (token) {
      rows = await db`
        select p.id, p.name, p.registration_number, p.registration_status, p.qr_token,
               t.name as team_name, cat.name as category_name
        from players p
        join teams t on t.id = p.team_id
        left join categories cat on cat.id = p.category_id
        where p.championship_id = ${id} and p.deleted_at is null and p.qr_token = ${token}
        limit 5
      `;
    } else if (registrationNumber) {
      rows = await db`
        select p.id, p.name, p.registration_number, p.registration_status, p.qr_token,
               t.name as team_name, cat.name as category_name
        from players p
        join teams t on t.id = p.team_id
        left join categories cat on cat.id = p.category_id
        where p.championship_id = ${id} and p.deleted_at is null
          and p.registration_number = ${registrationNumber}
        limit 5
      `;
    } else if (name) {
      rows = await db`
        select p.id, p.name, p.registration_number, p.registration_status, p.qr_token,
               t.name as team_name, cat.name as category_name
        from players p
        join teams t on t.id = p.team_id
        left join categories cat on cat.id = p.category_id
        where p.championship_id = ${id} and p.deleted_at is null
          and p.name ilike ${'%' + name + '%'}
        order by p.name
        limit 20
      `;
    } else {
      return c.json({ message: 'Informe token, número de inscrição ou nome.' }, 400);
    }

    const date = parseDateOnly(c.req.query('date')) || new Date().toISOString().slice(0, 10);
    const result = [];
    for (const r of rows) {
      const att = await db`
        select id, recorded_at from attendances
        where player_id = ${r.id} and attendance_date = ${date} and deleted_at is null
        limit 1
      `;
      result.push({
        id: r.id,
        name: r.name,
        teamName: r.team_name,
        categoryName: r.category_name,
        registrationNumber: r.registration_number,
        registrationStatus: r.registration_status,
        alreadyPresentToday: att.length > 0,
        presentAt: att[0]?.recorded_at ?? null,
      });
    }
    return c.json({ date, athletes: result });
  });

  youth.post('/championships/:id/attendance', async (c) => {
    const user = c.get('user');
    if (!canOperate(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const body = await c.req.json<{
      playerId?: string;
      token?: string;
      date?: string;
      note?: string;
      force?: boolean;
      justification?: string;
    }>();

    const date = parseDateOnly(body.date) || new Date().toISOString().slice(0, 10);
    let playerId = body.playerId;
    if (!playerId && body.token) {
      const found = await db`
        select id from players where championship_id = ${id} and qr_token = ${body.token} and deleted_at is null limit 1
      `;
      if (!found.length) return c.json({ message: 'QR inválido' }, 404);
      playerId = String(found[0].id);
    }
    if (!playerId) return c.json({ message: 'Informe o atleta' }, 400);

    const players = await db`
      select id, name, registration_status from players
      where id = ${playerId} and championship_id = ${id} and deleted_at is null limit 1
    `;
    if (!players.length) return c.json({ message: 'Atleta não encontrado' }, 404);

    const existing = await db`
      select id from attendances
      where player_id = ${playerId} and attendance_date = ${date} and deleted_at is null
      limit 1
    `;
    if (existing.length && !body.force) {
      return c.json({ message: 'Presença já registrada neste dia.', code: 'DUPLICATE' }, 409);
    }

    const now = new Date().toISOString();
    if (existing.length && body.force) {
      if (!isOrg(user) || !body.justification?.trim()) {
        return c.json({ message: 'Correção administrativa exige justificativa.' }, 400);
      }
      await db`
        update attendances set deleted_at = ${now}, updated_at = ${now}, note = ${body.justification}
        where id = ${existing[0].id}
      `;
      await writeAudit(db, {
        userId: user.userId,
        championshipId: id,
        entityType: 'attendance',
        entityId: String(existing[0].id),
        action: 'ATTENDANCE_CORRECT',
        changes: { justification: body.justification, date },
      });
    }

    const attId = uuid();
    await db`
      insert into attendances (id, championship_id, player_id, attendance_date, recorded_at, recorded_by, note, created_at, updated_at)
      values (${attId}, ${id}, ${playerId}, ${date}, ${now}, ${user.userId}, ${body.note ?? null}, ${now}, ${now})
    `;

    return c.json({
      ok: true,
      id: attId,
      playerId,
      athleteName: players[0].name,
      date,
      recordedAt: now,
    }, 201);
  });

  // ---- Relatórios / exportação ----
  youth.get('/championships/:id/reports/athletes', async (c) => {
    const user = c.get('user');
    if (!canExportPersonal(user)) return c.json({ message: 'Exportação restrita à organização/admin.' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);

    const format = (c.req.query('format') || 'json').toLowerCase();
    const teamId = c.req.query('teamId');
    const categoryId = c.req.query('categoryId');
    const status = c.req.query('status');
    const reportType = c.req.query('type') || 'general';

    const champs = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
    if (!champs.length) return c.json({ message: 'Não encontrado' }, 404);
    const ch = champs[0];

    let rows = await db`
      select p.name, p.birth_date, p.age_at_reference, p.document_type, p.document_number,
             p.guardian_name, p.guardian_cpf, p.guardian_phone, p.guardian_email,
             p.registration_number, p.registration_status, p.photo_url,
             t.name as team_name, t.id as team_id,
             cat.name as category_name,
             (select count(*)::int from consent_records cr where cr.player_id = p.id and cr.deleted_at is null) as consent_count,
             (select count(*)::int from attendances a where a.player_id = p.id and a.deleted_at is null) as attendance_count
      from players p
      join teams t on t.id = p.team_id
      left join categories cat on cat.id = p.category_id
      where p.championship_id = ${id} and p.deleted_at is null
        and (${teamId ?? null}::text is null or p.team_id = ${teamId ?? null})
        and (${categoryId ?? null}::text is null or p.category_id = ${categoryId ?? null})
        and (${status ?? null}::text is null or p.registration_status = ${status ?? null})
      order by t.name, p.name
    `;

    if (reportType === 'incomplete') {
      rows = rows.filter(
        (r) => !r.birth_date || !r.document_number || !r.guardian_cpf || !r.photo_url || r.registration_status === 'INCOMPLETE',
      );
    } else if (reportType === 'consents') {
      rows = rows.filter((r) => Number(r.consent_count) >= 2);
    } else if (reportType === 'pending') {
      rows = rows.filter((r) => r.registration_status === 'PENDING');
    } else if (reportType === 'approved') {
      rows = rows.filter((r) => r.registration_status === 'APPROVED');
    }

    const issuedAt = new Date().toISOString();
    const mapped = rows.map((r) => ({
      equipe: r.team_name,
      atleta: r.name,
      dataNascimento: r.birth_date ? String(r.birth_date).slice(0, 10) : '',
      idade: r.age_at_reference ?? '',
      categoria: r.category_name || '',
      tipoDocumento: r.document_type || '',
      documento: r.document_number || '',
      responsavel: r.guardian_name || '',
      cpfResponsavel: r.guardian_cpf || '',
      telefoneResponsavel: r.guardian_phone || '',
      emailResponsavel: r.guardian_email || '',
      inscricao: r.registration_number || '',
      situacaoInscricao: r.registration_status || '',
      autorizacoes: Number(r.consent_count) >= 2 ? 'Completas' : 'Pendentes',
      presencas: r.attendance_count,
    }));

    await writeAudit(db, {
      userId: user.userId,
      championshipId: id,
      entityType: 'report',
      entityId: id,
      action: 'EXPORT_ATHLETES',
      changes: { format, reportType, count: mapped.length, teamId, categoryId },
    });

    if (format === 'json') {
      return c.json({
        championship: ch.name,
        season: ch.season,
        issuedAt,
        total: mapped.length,
        rows: mapped,
      });
    }

    const headers = [
      'Equipe',
      'Atleta',
      'Data Nascimento',
      'Idade',
      'Categoria',
      'Tipo Documento',
      'Documento',
      'Responsável',
      'CPF Responsável',
      'Telefone',
      'E-mail',
      'Nº Inscrição',
      'Situação',
      'Autorizações',
      'Presenças',
    ];

    if (format === 'csv' || format === 'xlsx') {
      // CSV compatível com Excel (BOM + ;). xlsx solicitado → CSV com extensão .csv e content-type excel.
      const lines = [
        `"Campeonato";"${String(ch.name).replace(/"/g, '""')}"`,
        `"Emissão";"${issuedAt}"`,
        `"Total";${mapped.length}`,
        '',
        headers.map((h) => `"${h}"`).join(';'),
        ...mapped.map((r) =>
          [
            r.equipe,
            r.atleta,
            formatBrDate(String(r.dataNascimento)),
            r.idade,
            r.categoria,
            r.tipoDocumento,
            r.documento,
            r.responsavel,
            r.cpfResponsavel,
            r.telefoneResponsavel,
            r.emailResponsavel,
            r.inscricao,
            r.situacaoInscricao,
            r.autorizacoes,
            r.presencas,
          ]
            .map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`)
            .join(';'),
        ),
      ];
      const bom = '\uFEFF';
      const bodyCsv = bom + lines.join('\n');
      const filename =
        format === 'xlsx'
          ? `atletas-${id.slice(0, 8)}.csv`
          : `atletas-${id.slice(0, 8)}.csv`;
      return new Response(bodyCsv, {
        headers: {
          'Content-Type':
            format === 'xlsx'
              ? 'application/vnd.ms-excel; charset=utf-8'
              : 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    // PDF/HTML imprimível
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/>
<title>Relatório — ${escapeHtml(String(ch.name))}</title>
<style>
  body{font-family:system-ui,sans-serif;font-size:12px;color:#111;margin:24px}
  h1{font-size:18px;margin:0 0 4px} .meta{color:#555;margin-bottom:16px}
  table{border-collapse:collapse;width:100%} th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}
  th{background:#f3f3f3} @media print{button{display:none}}
</style></head><body>
<button onclick="window.print()">Imprimir / Salvar PDF</button>
<h1>${escapeHtml(String(ch.name))}</h1>
<div class="meta">Temporada ${escapeHtml(String(ch.season))} · Emissão ${escapeHtml(formatBrDateTime(issuedAt))} · Total ${mapped.length}</div>
<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join('')}</tr></thead>
<tbody>
${mapped
  .map(
    (r) => `<tr>
<td>${escapeHtml(String(r.equipe))}</td>
<td>${escapeHtml(String(r.atleta))}</td>
<td>${escapeHtml(formatBrDate(String(r.dataNascimento)))}</td>
<td>${escapeHtml(String(r.idade))}</td>
<td>${escapeHtml(String(r.categoria))}</td>
<td>${escapeHtml(String(r.tipoDocumento))}</td>
<td>${escapeHtml(String(r.documento))}</td>
<td>${escapeHtml(String(r.responsavel))}</td>
<td>${escapeHtml(String(r.cpfResponsavel))}</td>
<td>${escapeHtml(String(r.telefoneResponsavel))}</td>
<td>${escapeHtml(String(r.emailResponsavel))}</td>
<td>${escapeHtml(String(r.inscricao))}</td>
<td>${escapeHtml(String(r.situacaoInscricao))}</td>
<td>${escapeHtml(String(r.autorizacoes))}</td>
<td>${escapeHtml(String(r.presencas))}</td>
</tr>`,
  )
  .join('')}
</tbody></table>
</body></html>`;

    return new Response(html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Disposition': format === 'pdf' ? 'inline; filename="relatorio.html"' : 'inline',
      },
    });
  });

  youth.get('/championships/:id/reports/execution', async (c) => {
    const user = c.get('user');
    if (!canExportPersonal(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const format = (c.req.query('format') || 'json').toLowerCase();

    const champs = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
    if (!champs.length) return c.json({ message: 'Não encontrado' }, 404);
    const ch = champs[0];
    const athleteGoal = Number(ch.athlete_goal ?? 360);

    const [insc] = await db`
      select count(*)::int as c from players where championship_id = ${id} and deleted_at is null
        and coalesce(registration_status,'PENDING') <> 'REJECTED'
    `;
    const [aprov] = await db`
      select count(*)::int as c from players where championship_id = ${id} and deleted_at is null
        and registration_status = 'APPROVED'
    `;
    const [present] = await db`
      select count(distinct player_id)::int as c from attendances
      where championship_id = ${id} and deleted_at is null
    `;
    const byTeam = await db`
      select t.name,
        count(distinct p.id)::int as inscritos,
        count(distinct a.player_id)::int as presentes
      from teams t
      left join players p on p.team_id = t.id and p.deleted_at is null
        and coalesce(p.registration_status,'PENDING') <> 'REJECTED'
      left join attendances a on a.player_id = p.id and a.deleted_at is null
      where t.championship_id = ${id} and t.deleted_at is null
      group by t.id, t.name order by t.name
    `;
    const byCategory = await db`
      select coalesce(cat.name,'Sem categoria') as name, count(p.id)::int as c
      from players p
      left join categories cat on cat.id = p.category_id
      where p.championship_id = ${id} and p.deleted_at is null
        and coalesce(p.registration_status,'PENDING') <> 'REJECTED'
      group by cat.name order by c desc
    `;
    const presenceByDay = await db`
      select to_char(attendance_date, 'YYYY-MM-DD') as day, count(*)::int as c
      from attendances where championship_id = ${id} and deleted_at is null
      group by attendance_date order by day
    `;

    const totalInsc = Number(insc?.c || 0);
    const payload = {
      championship: String(ch.name),
      season: String(ch.season),
      issuedAt: new Date().toISOString(),
      totals: {
        inscritos: totalInsc,
        aprovados: Number(aprov?.c || 0),
        presentes: Number(present?.c || 0),
        meta: athleteGoal,
        percentualMeta: athleteGoal ? Math.round((totalInsc / athleteGoal) * 1000) / 10 : 0,
      },
      byTeam: byTeam.map((r) => ({
        equipe: r.name,
        inscritos: r.inscritos,
        presentes: r.presentes,
      })),
      byCategory: byCategory.map((r) => ({ categoria: r.name, total: r.c })),
      presenceByDay: presenceByDay.map((r) => ({ dia: formatBrDate(String(r.day)), total: r.c })),
    };

    await writeAudit(db, {
      userId: user.userId,
      championshipId: id,
      entityType: 'report',
      entityId: id,
      action: 'EXPORT_EXECUTION',
      changes: { format },
    });

    if (format === 'json') return c.json(payload);

    if (format === 'csv' || format === 'xlsx') {
      const lines = [
        `"Relatório consolidado";"${payload.championship}"`,
        `"Inscritos";${payload.totals.inscritos}`,
        `"Aprovados";${payload.totals.aprovados}`,
        `"Presentes";${payload.totals.presentes}`,
        `"Meta";${payload.totals.meta}`,
        `"% Meta";${payload.totals.percentualMeta}`,
        '',
        '"Equipe";"Inscritos";"Presentes"',
        ...payload.byTeam.map((r) => `"${r.equipe}";${r.inscritos};${r.presentes}`),
      ];
      return new Response('\uFEFF' + lines.join('\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="execucao-${id.slice(0, 8)}.csv"`,
        },
      });
    }

    const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/>
<title>Prestação de contas — ${escapeHtml(payload.championship)}</title>
<style>body{font-family:system-ui;margin:24px;font-size:13px}h1{font-size:20px}table{border-collapse:collapse;width:100%;margin-top:12px}td,th{border:1px solid #ccc;padding:6px}</style>
</head><body>
<button onclick="print()">Imprimir / PDF</button>
<h1>Prestação de contas — ${escapeHtml(payload.championship)}</h1>
<p>Emissão: ${escapeHtml(formatBrDateTime(payload.issuedAt))}</p>
<ul>
<li>Inscritos: <b>${payload.totals.inscritos}</b></li>
<li>Aprovados: <b>${payload.totals.aprovados}</b></li>
<li>Presentes (ao menos 1 dia): <b>${payload.totals.presentes}</b></li>
<li>Meta: <b>${payload.totals.meta}</b> (${payload.totals.percentualMeta}%)</li>
</ul>
<h2>Por equipe</h2>
<table><tr><th>Equipe</th><th>Inscritos</th><th>Presentes</th></tr>
${payload.byTeam.map((r) => `<tr><td>${escapeHtml(r.equipe)}</td><td>${r.inscritos}</td><td>${r.presentes}</td></tr>`).join('')}
</table>
<h2>Por categoria</h2>
<table><tr><th>Categoria</th><th>Total</th></tr>
${payload.byCategory.map((r) => `<tr><td>${escapeHtml(r.categoria)}</td><td>${r.total}</td></tr>`).join('')}
</table>
<h2>Presença por dia</h2>
<table><tr><th>Dia</th><th>Total</th></tr>
${payload.presenceByDay.map((r) => `<tr><td>${escapeHtml(r.dia)}</td><td>${r.total}</td></tr>`).join('')}
</table>
</body></html>`;
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  });

  youth.get('/championships/:id/consents', async (c) => {
    const user = c.get('user');
    if (!canExportPersonal(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const rows = await db`
      select cr.*, p.name as player_name, p.registration_number
      from consent_records cr
      join players p on p.id = cr.player_id
      where cr.championship_id = ${id} and cr.deleted_at is null
      order by cr.accepted_at desc
      limit 500
    `;
    return c.json(
      rows.map((r) => ({
        id: r.id,
        playerId: r.player_id,
        playerName: r.player_name,
        registrationNumber: r.registration_number,
        guardianName: r.guardian_name,
        guardianCpf: r.guardian_cpf,
        termType: r.term_type,
        termVersion: r.term_version,
        acceptedAt: r.accepted_at,
      })),
    );
  });

  youth.get('/championships/:id/audit-logs', async (c) => {
    const user = c.get('user');
    if (!isOrg(user)) return c.json({ message: 'Acesso negado' }, 403);
    const db = c.get('sql');
    const id = c.req.param('id');
    const err = await assertChampAccess(db, user, id);
    if (err) return c.json(err, 403);
    const rows = await db`
      select * from audit_logs where championship_id = ${id}
      order by created_at desc limit 200
    `;
    return c.json(rows);
  });
}

function formatBrDate(iso: string) {
  if (!iso || iso.length < 10) return iso || '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function formatBrDateTime(iso: string) {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

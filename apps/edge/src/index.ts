import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { sql as makeSql, type Sql } from './db';
import { authMiddleware, hashPassword, signToken, verifyPassword, type AuthUser } from './auth';
import type { Env } from './env';
import { ageOnReference, ensureYouthSchema, registerProtectedYouthRoutes, registerPublicYouthRoutes } from './youth';

type Vars = { user: AuthUser; sql: Sql };
const app = new Hono<{ Bindings: Env; Variables: Vars }>();

app.use('*', cors({ origin: '*', allowHeaders: ['Content-Type', 'Authorization'] }));

let schemaReady: Promise<void> | null = null;

async function ensureSchema(db: Sql) {
  // Time pode existir sem campeonato; vínculo fica em standings (+ championship_id opcional)
  await db`ALTER TABLE teams ALTER COLUMN championship_id DROP NOT NULL`.catch(() => undefined);
  // Eventos da partida: gols, assistências e cartões (controle de premiação/suspensão)
  await db`
    CREATE TABLE IF NOT EXISTS match_events (
      id TEXT PRIMARY KEY,
      match_id TEXT NOT NULL,
      team_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      minute INT NOT NULL DEFAULT 0,
      related_player_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      deleted_at TIMESTAMPTZ
    )
  `.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS match_events_match_id_idx ON match_events (match_id)`.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS match_events_player_id_idx ON match_events (player_id)`.catch(() => undefined);
  await db`CREATE INDEX IF NOT EXISTS match_events_type_idx ON match_events (event_type)`.catch(() => undefined);
  await ensureYouthSchema(db);
}

app.use('/api/*', async (c, next) => {
  if (!c.env.DATABASE_URL) return c.json({ message: 'DATABASE_URL missing' }, 500);
  const db = makeSql(c.env.DATABASE_URL);
  c.set('sql', db);
  if (!schemaReady) {
    schemaReady = ensureSchema(db).catch((err) => {
      schemaReady = null;
      console.error('ensureSchema failed', err);
      throw err;
    });
  }
  try {
    await schemaReady;
  } catch (err) {
    return c.json({ message: 'Falha ao preparar banco', detail: String(err) }, 500);
  }
  await next();
});

app.onError((err, c) => {
  console.error('api error', err);
  return c.json({ message: err.message || 'Erro interno', detail: String(err) }, 500);
});

function uuid() {
  return crypto.randomUUID();
}

/** Senha temporária legível (sem caracteres ambíguos) */
function generateTempPassword(length = 10) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

function slugify(name: string, id: string) {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${base}-${id.slice(0, 8)}`;
}

const FREE_TEAM_QUOTA = 4;
let teamOwnerColumnReady = false;

async function ensureTeamOwnerColumn(db: Sql) {
  if (teamOwnerColumnReady) return;
  await db`ALTER TABLE teams ADD COLUMN IF NOT EXISTS owner_user_id UUID`;
  teamOwnerColumnReady = true;
}

async function countOwnerTeams(db: Sql, ownerId: string) {
  const [row] = await db`
    select count(distinct t.id)::int as c
    from teams t
    left join standings s on s.team_id = t.id and s.deleted_at is null
    left join championships ch_s on ch_s.id = s.championship_id and ch_s.deleted_at is null
    left join championships ch_t on ch_t.id = t.championship_id and ch_t.deleted_at is null
    where t.deleted_at is null
      and (ch_s.owner_id = ${ownerId} or ch_t.owner_id = ${ownerId})
  `;
  return Number(row?.c || 0);
}

async function teamInChampionship(db: Sql, teamId: string, championshipId: string) {
  const viaStanding = await db`
    select 1 from standings
    where team_id = ${teamId} and championship_id = ${championshipId} and deleted_at is null
    limit 1
  `;
  if (viaStanding.length) return true;
  const viaTeam = await db`
    select 1 from teams
    where id = ${teamId} and championship_id = ${championshipId} and deleted_at is null
    limit 1
  `;
  return viaTeam.length > 0;
}

async function listTeamsInChampionship(db: Sql, championshipId: string) {
  return db`
    select distinct on (t.id) t.*,
      (select count(*)::int from players p where p.team_id = t.id and p.deleted_at is null) as player_count
    from teams t
    left join standings s on s.team_id = t.id and s.championship_id = ${championshipId} and s.deleted_at is null
    where t.deleted_at is null
      and (s.team_id is not null or t.championship_id = ${championshipId})
    order by t.id, t.name asc
  `;
}

async function getOwnerPlan(db: Sql, ownerId: string) {
  const rows = await db`
    select id, email, name, role, max_teams, plan_expires_at
    from users where id = ${ownerId} and deleted_at is null limit 1
  `;
  if (!rows.length) return null;
  const u = rows[0];
  const role = String(u.role);
  if (role === 'ADMIN') {
    return {
      ownerId,
      email: String(u.email),
      name: String(u.name),
      role,
      maxTeams: 9999,
      planExpiresAt: null as string | null,
      usedTeams: await countOwnerTeams(db, ownerId),
      unlimited: true,
      planActive: true,
      effectiveMaxTeams: 9999,
    };
  }
  const maxTeams = Number(u.max_teams ?? FREE_TEAM_QUOTA);
  const expires = u.plan_expires_at ? new Date(String(u.plan_expires_at)) : null;
  const expired = Boolean(expires && expires.getTime() < Date.now());
  const effectiveMaxTeams = expired ? FREE_TEAM_QUOTA : maxTeams;
  const usedTeams = await countOwnerTeams(db, ownerId);
  return {
    ownerId,
    email: String(u.email),
    name: String(u.name),
    role,
    maxTeams,
    planExpiresAt: expires ? expires.toISOString() : null,
    usedTeams,
    unlimited: false,
    planActive: !expired && maxTeams > FREE_TEAM_QUOTA,
    effectiveMaxTeams,
  };
}

async function assertOwnerCanAddTeam(db: Sql, ownerId: string) {
  const plan = await getOwnerPlan(db, ownerId);
  if (!plan) return { message: 'Organização não encontrada.' };
  if (plan.unlimited) return null;
  if (plan.usedTeams >= plan.effectiveMaxTeams) {
    return {
      message: `Limite de ${plan.effectiveMaxTeams} times atingido. Assine o plano pelo WhatsApp/e-mail para o admin liberar mais vagas.`,
      code: 'TEAM_QUOTA_EXCEEDED',
      usedTeams: plan.usedTeams,
      maxTeams: plan.effectiveMaxTeams,
    };
  }
  return null;
}

app.get('/api/health', (c) => c.json({ ok: true, service: 'liga-certa' }));

// ---- Auth ----
app.post('/api/auth/register', async (c) => {
  const body = await c.req.json<{ name: string; email: string; password: string; role?: string; teamId?: string }>();
  const db = c.get('sql');
  const existing = await db`select id from users where email = ${body.email} and deleted_at is null limit 1`;
  if (existing.length) return c.json({ message: 'E-mail já cadastrado' }, 409);
  const role = ['ORGANIZER', 'TEAM', 'VIEWER'].includes(body.role || '') ? body.role! : 'ORGANIZER';
  const id = uuid();
  const passwordHash = await hashPassword(body.password);
  const now = new Date().toISOString();
  // Organização começa no gratuito (4 times). Conta de time é livre.
  const maxTeams = role === 'ORGANIZER' ? 4 : 0;
  await db`
    insert into users (id, name, email, password_hash, role, team_id, max_teams, must_change_password, created_at, updated_at)
    values (${id}, ${body.name}, ${body.email}, ${passwordHash}, ${role}::"UserRole", ${body.teamId ?? null}, ${maxTeams}, false, ${now}, ${now})
  `;
  return c.json({ id, email: body.email, name: body.name, role, teamId: body.teamId ?? null, maxTeams }, 201);
});

app.post('/api/auth/login', async (c) => {
  const body = await c.req.json<{ email: string; password: string }>();
  const db = c.get('sql');
  const rows = await db`
    select id, name, email, password_hash, role, team_id, max_teams, plan_expires_at, must_change_password
    from users where email = ${body.email} and deleted_at is null limit 1
  `;
  if (!rows.length) return c.json({ message: 'E-mail ou senha incorretos.' }, 401);
  const user = rows[0] as Record<string, unknown>;
  const ok = await verifyPassword(body.password, String(user.password_hash));
  if (!ok) return c.json({ message: 'E-mail ou senha incorretos.' }, 401);
  const authUser: AuthUser = {
    userId: String(user.id),
    email: String(user.email),
    role: String(user.role),
    teamId: (user.team_id as string | null) ?? null,
  };
  const accessToken = await signToken(c.env.JWT_SECRET, authUser);
  const plan = String(user.role) === 'ORGANIZER' || String(user.role) === 'ADMIN'
    ? await getOwnerPlan(db, authUser.userId)
    : null;
  const mustChangePassword = Boolean(user.must_change_password);
  return c.json(
    {
      accessToken,
      mustChangePassword,
      user: {
        id: authUser.userId,
        name: user.name,
        email: authUser.email,
        role: authUser.role,
        teamId: authUser.teamId,
        mustChangePassword,
        maxTeams: plan?.effectiveMaxTeams ?? user.max_teams ?? null,
        planExpiresAt: plan?.planExpiresAt ?? null,
        usedTeams: plan?.usedTeams ?? null,
        planActive: plan?.planActive ?? null,
      },
    },
    201,
  );
});

app.post('/api/auth/forgot-password', async (c) => {
  await c.req.json().catch(() => ({}));
  return c.json({ message: 'Se o e-mail existir, instruções foram enviadas. Se precisar, peça ao admin para resetar a senha.' });
});

const api = new Hono<{ Bindings: Env; Variables: Vars }>();
registerPublicYouthRoutes(api);

api.get('/public/championships', async (c) => {
  const db = makeSql(c.env.DATABASE_URL);
  const q = c.req.query('q')?.trim();
  const rows = q
    ? await db`
        select ch.id, ch.name, ch.season, ch.status, ch.start_date, ch.end_date, il.slug
        from championships ch
        left join invite_links il on il.championship_id = ch.id and il.type = 'CHAMPIONSHIP'::"InviteLinkType" and il.is_active = true and il.deleted_at is null
        where ch.deleted_at is null and ch.name ilike ${'%' + q + '%'}
        order by ch.created_at desc limit 20
      `
    : await db`
        select ch.id, ch.name, ch.season, ch.status, ch.start_date, ch.end_date, il.slug
        from championships ch
        left join invite_links il on il.championship_id = ch.id and il.type = 'CHAMPIONSHIP'::"InviteLinkType" and il.is_active = true and il.deleted_at is null
        where ch.deleted_at is null
        order by ch.created_at desc limit 12
      `;
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      season: r.season,
      status: r.status,
      startDate: r.start_date,
      endDate: r.end_date,
      slug: r.slug,
    })),
  );
});

api.get('/public/:slug', async (c) => {
  const db = makeSql(c.env.DATABASE_URL);
  const rows = await db`
    select il.*, ch.name as championship_name, ch.season, t.name as team_name
    from invite_links il
    left join championships ch on ch.id = il.championship_id
    left join teams t on t.id = il.team_id
    where lower(il.slug) = ${c.req.param('slug').toLowerCase()} and il.is_active = true and il.deleted_at is null
    limit 1
  `;
  if (!rows.length) return c.json(null);
  const link = rows[0];
  let standings: unknown[] = [];
  let matches: unknown[] = [];
  if (link.championship_id) {
    standings = await db`
      select s.id, s.played, s.wins, s.draws, s.losses, s.goals_for as "goalsFor", s.goals_against as "goalsAgainst",
             s.points, t.name as "teamName"
      from standings s
      join teams t on t.id = s.team_id
      where s.championship_id = ${link.championship_id} and s.deleted_at is null
      order by s.points desc, s.goals_for desc
    `;
    matches = await db`
      select m.id, m.home_score as "homeScore", m.away_score as "awayScore", m.status, m.scheduled_at as "scheduledAt",
             ht.name as "homeName", at.name as "awayName"
      from matches m
      join rounds r on r.id = m.round_id
      join teams ht on ht.id = m.home_team_id
      join teams at on at.id = m.away_team_id
      where r.championship_id = ${link.championship_id} and m.deleted_at is null
      order by m.scheduled_at desc
      limit 40
    `;
  }
  return c.json({
    title: link.championship_name || link.team_name,
    season: link.season,
    type: link.type,
    standings,
    matches,
  });
});

api.use('*', authMiddleware);
registerProtectedYouthRoutes(api);

function isOrg(user: AuthUser) {
  return user.role === 'ADMIN' || user.role === 'ORGANIZER';
}

function requireOrg(c: { get: (k: 'user') => AuthUser; json: (b: unknown, s?: number) => Response }) {
  const user = c.get('user');
  if (!isOrg(user)) return c.json({ message: 'Apenas administrador ou organização pode fazer isso.' }, 403);
  return null;
}

async function championshipOwnedBy(db: Sql, user: AuthUser, championshipId: string) {
  if (user.role === 'ADMIN') return true;
  const rows = await db`
    select id from championships
    where id = ${championshipId} and owner_id = ${user.userId} and deleted_at is null
    limit 1
  `;
  return rows.length > 0;
}

async function assertChampionshipOwner(db: Sql, user: AuthUser, championshipId: string) {
  if (await championshipOwnedBy(db, user, championshipId)) return null;
  return { message: 'Você só gerencia campeonatos da sua organização.' };
}

async function assertTeamAccess(db: Sql, user: AuthUser, teamId: string) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'TEAM') return user.teamId === teamId;
  if (user.role === 'ORGANIZER') {
    const rows = await db`
      select t.id from teams t
      left join standings s on s.team_id = t.id and s.deleted_at is null
      left join championships ch_s on ch_s.id = s.championship_id and ch_s.deleted_at is null
      left join championships ch_t on ch_t.id = t.championship_id and ch_t.deleted_at is null
      where t.id = ${teamId} and t.deleted_at is null
        and (ch_s.owner_id = ${user.userId} or ch_t.owner_id = ${user.userId})
      limit 1
    `;
    return rows.length > 0;
  }
  return false;
}

// ---- Invite join (TIME) ----
api.post('/invite/join', async (c) => {
  const user = c.get('user');
  if (user.role !== 'TEAM') return c.json({ message: 'Somente contas de time entram com código.' }, 403);
  const body = await c.req.json<{ code: string; teamName?: string; shortName?: string }>();
  const code = (body.code || '').trim().toLowerCase();
  if (!code) return c.json({ message: 'Informe o código do torneio.' }, 400);
  const db = c.get('sql');
  const invites = await db`
    select * from invite_links
    where lower(slug) = ${code} and is_active = true and deleted_at is null
      and type = 'CHAMPIONSHIP'::"InviteLinkType"
    limit 1
  `;
  if (!invites.length || !invites[0].championship_id) {
    return c.json({ message: 'Código inválido ou expirado.' }, 404);
  }
  const championshipId = String(invites[0].championship_id);
  const champs = await db`select owner_id from championships where id = ${championshipId} and deleted_at is null limit 1`;
  if (!champs.length) return c.json({ message: 'Campeonato não encontrado.' }, 404);
  const ownerId = String(champs[0].owner_id);
  const now = new Date().toISOString();
  let teamId = user.teamId;

  if (teamId) {
    const current = await db`
      select id, name, short_name from teams
      where id = ${teamId} and deleted_at is null limit 1
    `;
    if (!current.length) teamId = null;
  }

  if (!teamId) {
    if (!body.teamName?.trim() || !body.shortName?.trim()) {
      return c.json({
        message: 'Crie seu time antes (nome e sigla) ou cadastre em Meu time e depois entre com o código.',
        code: 'TEAM_REQUIRED',
      }, 400);
    }
    const quotaErr = await assertOwnerCanAddTeam(db, ownerId);
    if (quotaErr) return c.json(quotaErr, 403);
    teamId = uuid();
    await db`
      insert into teams (id, name, short_name, championship_id, created_at, updated_at)
      values (${teamId}, ${body.teamName.trim()}, ${body.shortName.trim()}, ${championshipId}, ${now}, ${now})
    `;
    await db`update users set team_id = ${teamId}, updated_at = ${now} where id = ${user.userId}`;
  } else {
    // Reutiliza o time existente — só vincula ao campeonato
    const already = await teamInChampionship(db, teamId, championshipId);
    if (!already) {
      const quotaErr = await assertOwnerCanAddTeam(db, ownerId);
      if (quotaErr) return c.json(quotaErr, 403);
    }
    await db`
      update teams set
        championship_id = coalesce(championship_id, ${championshipId}),
        updated_at = ${now}
      where id = ${teamId}
    `;
  }

  await db`
    insert into standings (id, team_id, championship_id, created_at, updated_at)
    values (${uuid()}, ${teamId}, ${championshipId}, ${now}, ${now})
    on conflict (team_id, championship_id) do update set deleted_at = null, updated_at = ${now}
  `;

  const accessToken = await signToken(c.env.JWT_SECRET, {
    userId: user.userId,
    email: user.email,
    role: user.role,
    teamId,
  });

  return c.json({
    message: 'Time vinculado ao torneio. Dados do time foram aproveitados.',
    teamId,
    championshipId,
    inviteSlug: invites[0].slug,
    accessToken,
  });
});

// ---- Championships ----
api.get('/championships', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  let rows: Record<string, unknown>[] = [];
  if (user.role === 'ADMIN' || user.role === 'STAFF') {
    rows = await db`select * from championships where deleted_at is null order by created_at desc`;
  } else if (user.role === 'TEAM' && user.teamId) {
    rows = await db`
      select distinct ch.* from championships ch
      left join standings s on s.championship_id = ch.id and s.team_id = ${user.teamId} and s.deleted_at is null
      left join teams t on t.id = ${user.teamId} and t.championship_id = ch.id and t.deleted_at is null
      where ch.deleted_at is null and (s.team_id is not null or t.id is not null)
      order by ch.created_at desc
    `;
  } else if (user.role === 'TEAM') {
    rows = [];
  } else {
    rows = await db`select * from championships where deleted_at is null and owner_id = ${user.userId} order by created_at desc`;
  }
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      season: r.season,
      logoUrl: r.logo_url,
      bannerUrl: r.banner_url,
      status: r.status,
      format: r.format,
      groupCount: r.group_count,
      startDate: r.start_date,
      endDate: r.end_date,
      maxTeams: r.max_teams,
      athleteGoal: r.athlete_goal,
      maxAthletes: r.max_athletes,
      registrationsOpen: r.registrations_open,
    })),
  );
});

api.get('/championships/:id', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  const rows = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
  if (!rows.length) return c.json(null, 404);
  const r = rows[0];
  if (user.role === 'TEAM') {
    if (!user.teamId) return c.json({ message: 'Crie seu time e entre no torneio com o código.' }, 403);
    if (!(await teamInChampionship(db, user.teamId, id))) {
      return c.json({ message: 'Seu time não participa deste torneio.' }, 403);
    }
  } else if (user.role === 'ORGANIZER' && r.owner_id !== user.userId) {
    return c.json({ message: 'Campeonato de outra organização.' }, 403);
  } else if (user.role === 'STAFF') {
    // mesário: leitura operacional
  }
  const invites = await db`
    select slug from invite_links
    where championship_id = ${r.id} and type = 'CHAMPIONSHIP'::"InviteLinkType"
      and is_active = true and deleted_at is null
    limit 1
  `;
  const categories = await db`
    select id, name, age_min, age_max, max_slots from categories
    where championship_id = ${id} and deleted_at is null order by age_min
  `.catch(() => []);
  return c.json({
    id: r.id,
    name: r.name,
    season: r.season,
    description: r.description,
    logoUrl: r.logo_url,
    bannerUrl: r.banner_url,
    location: r.location,
    regulation: r.regulation,
    status: r.status,
    format: r.format,
    groupCount: r.group_count,
    startDate: r.start_date,
    endDate: r.end_date,
    registrationStart: r.registration_start,
    registrationEnd: r.registration_end,
    maxTeams: r.max_teams ?? 64,
    athleteGoal: r.athlete_goal ?? 360,
    maxAthletes: r.max_athletes ?? 360,
    maxAthletesPerTeam: r.max_athletes_per_team ?? 20,
    ageMin: r.age_min ?? 9,
    ageMax: r.age_max ?? 15,
    ageReferenceDate: r.age_reference_date,
    termsParticipation: r.terms_participation,
    termsImageUse: r.terms_image_use,
    termsVersion: r.terms_version ?? 'v1',
    primaryColor: r.primary_color,
    secondaryColor: r.secondary_color,
    registrationsOpen: Boolean(r.registrations_open),
    inviteSlug: user.role === 'TEAM' ? null : invites[0]?.slug || null,
    categories: (categories || []).map((x: Record<string, unknown>) => ({
      id: x.id,
      name: x.name,
      ageMin: x.age_min,
      ageMax: x.age_max,
      maxSlots: x.max_slots,
    })),
    registrationPublicPath: `/inscricao/${id}`,
  });
});

api.post('/championships', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const body = await c.req.json<{
    name: string;
    season: string;
    startDate?: string;
    endDate?: string;
    format?: string;
    groupCount?: number;
    maxTeams?: number;
    athleteGoal?: number;
    maxAthletes?: number;
    ageMin?: number;
    ageMax?: number;
  }>();
  const db = c.get('sql');
  const user = c.get('user');
  const id = uuid();
  const now = new Date().toISOString();
  const format = body.format || 'LEAGUE';
  const groupCount = format === 'GROUPS_CUP' ? body.groupCount ?? 4 : null;
  const maxTeams = body.maxTeams ?? 64;
  const athleteGoal = body.athleteGoal ?? 360;
  const maxAthletes = body.maxAthletes ?? 360;
  const ageMin = body.ageMin ?? 9;
  const ageMax = body.ageMax ?? 15;
  const ageRef = body.startDate ? String(body.startDate).slice(0, 10) : now.slice(0, 10);
  await db`
    insert into championships (
      id, name, season, status, format, group_count, start_date, end_date, owner_id,
      max_teams, athlete_goal, max_athletes, age_min, age_max, age_reference_date,
      terms_version, created_at, updated_at
    )
    values (
      ${id}, ${body.name}, ${body.season}, 'DRAFT'::"ChampionshipStatus", ${format}::"ChampionshipFormat", ${groupCount},
      ${body.startDate ?? null}, ${body.endDate ?? null}, ${user.userId},
      ${maxTeams}, ${athleteGoal}, ${maxAthletes}, ${ageMin}, ${ageMax}, ${ageRef},
      'v1', ${now}, ${now}
    )
  `;
  const slug = slugify(body.name, id);
  await db`
    insert into invite_links (id, slug, type, championship_id, is_active, created_at, updated_at)
    values (${uuid()}, ${slug}, 'CHAMPIONSHIP'::"InviteLinkType", ${id}, true, ${now}, ${now})
  `;
  if (format === 'GROUPS_CUP' && groupCount) {
    for (let i = 0; i < groupCount; i++) {
      await db`
        insert into groups (id, name, championship_id, created_at, updated_at)
        values (${uuid()}, ${`Grupo ${String.fromCharCode(65 + i)}`}, ${id}, ${now}, ${now})
      `;
    }
  }
  // Categorias padrão configuráveis (9–15)
  const defaultCats = [
    { name: 'Sub-11', ageMin: 9, ageMax: 11 },
    { name: 'Sub-13', ageMin: 12, ageMax: 13 },
    { name: 'Sub-15', ageMin: 14, ageMax: 15 },
  ];
  for (const cat of defaultCats) {
    if (cat.ageMin >= ageMin && cat.ageMax <= ageMax) {
      await db`
        insert into categories (id, championship_id, name, age_min, age_max, created_at, updated_at)
        values (${uuid()}, ${id}, ${cat.name}, ${cat.ageMin}, ${cat.ageMax}, ${now}, ${now})
      `.catch(() => undefined);
    }
  }
  return c.json({
    id,
    name: body.name,
    season: body.season,
    format,
    groupCount,
    status: 'DRAFT',
    inviteSlug: slug,
    maxTeams,
    athleteGoal,
    maxAthletes,
    registrationPublicPath: `/inscricao/${id}`,
  }, 201);
});

api.patch('/championships/:id', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  const ownerErr = await assertChampionshipOwner(db, user, id);
  if (ownerErr) return c.json(ownerErr, 403);
  const now = new Date().toISOString();
  await db`
    update championships set
      name = coalesce(${(body.name as string) ?? null}, name),
      season = coalesce(${(body.season as string) ?? null}, season),
      status = coalesce(${(body.status as string) ?? null}::"ChampionshipStatus", status),
      format = coalesce(${(body.format as string) ?? null}::"ChampionshipFormat", format),
      start_date = coalesce(${(body.startDate as string) ?? null}, start_date),
      end_date = coalesce(${(body.endDate as string) ?? null}, end_date),
      updated_at = ${now}
    where id = ${id}
  `;
  const rows = await db`select * from championships where id = ${id} limit 1`;
  const r = rows[0];
  return c.json({
    id: r.id,
    name: r.name,
    season: r.season,
    status: r.status,
    format: r.format,
    groupCount: r.group_count,
    startDate: r.start_date,
    endDate: r.end_date,
  });
});

api.delete('/championships/:id', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  const ownerErr = await assertChampionshipOwner(db, user, id);
  if (ownerErr) return c.json(ownerErr, 403);
  await db`update championships set deleted_at = ${new Date().toISOString()} where id = ${id}`;
  return c.json({ message: 'Campeonato excluído' });
});

api.get('/championships/:id/bracket', async (c) => {
  const db = c.get('sql');
  const id = c.req.param('id');
  const champs = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
  if (!champs.length) return c.json({ message: 'Campeonato não encontrado' }, 404);
  const rounds = await db`
    select * from rounds
    where championship_id = ${id} and deleted_at is null and stage not in ('LEAGUE'::"BracketStage", 'GROUP'::"BracketStage")
    order by number asc
  `;
  const enriched = [];
  for (const round of rounds) {
    const matches = await db`
      select m.*,
        json_build_object('id', ht.id, 'name', ht.name) as home_team,
        json_build_object('id', at.id, 'name', at.name) as away_team
      from matches m
      join teams ht on ht.id = m.home_team_id
      join teams at on at.id = m.away_team_id
      where m.round_id = ${round.id} and m.deleted_at is null
      order by m.bracket_slot asc nulls last
    `;
    enriched.push({
      id: round.id,
      name: round.name,
      number: round.number,
      stage: round.stage,
      matches: matches.map((m) => ({
        id: m.id,
        homeScore: m.home_score,
        awayScore: m.away_score,
        homeTeam: m.home_team,
        awayTeam: m.away_team,
        status: m.status,
      })),
    });
  }
  const groups = await db`
    select g.*, coalesce(json_agg(json_build_object('id', t.id, 'name', t.name)) filter (where t.id is not null), '[]') as teams
    from groups g
    left join teams t on t.group_id = g.id and t.deleted_at is null
    where g.championship_id = ${id} and g.deleted_at is null
    group by g.id
    order by g.name asc
  `;
  return c.json({ championship: champs[0], rounds: enriched, groups });
});

// ---- Teams ----
api.get('/teams', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const championshipId = c.req.query('championshipId');
  await ensureTeamOwnerColumn(db);
  const mapTeam = (t: Record<string, unknown>) => ({
    id: t.id,
    name: t.name,
    shortName: t.short_name,
    shieldUrl: t.shield_url,
    championshipId: t.championship_id,
    groupId: t.group_id,
    ownerUserId: t.owner_user_id ?? null,
    playerCount: Number(t.player_count ?? 0),
  });
  if (user.role === 'TEAM') {
    if (!user.teamId) return c.json([]);
    const rows = await db`select * from teams where id = ${user.teamId} and deleted_at is null`;
    return c.json(rows.map(mapTeam));
  }
  if (championshipId) {
    if (user.role === 'ORGANIZER' && !(await championshipOwnedBy(db, user, championshipId))) {
      return c.json({ message: 'Campeonato de outra organização.' }, 403);
    }
    const rows = await listTeamsInChampionship(db, championshipId);
    return c.json(
      rows
        .map(mapTeam)
        .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR')),
    );
  }
  if (user.role === 'ADMIN') {
    const rows = await db`
      select t.*,
        (select count(*)::int from players p where p.team_id = t.id and p.deleted_at is null) as player_count
      from teams t
      where t.deleted_at is null
      order by t.name asc
    `;
    return c.json(rows.map(mapTeam));
  }
  const rows = await db`
    select distinct on (t.id) t.*,
      (select count(*)::int from players p where p.team_id = t.id and p.deleted_at is null) as player_count
    from teams t
    left join standings s on s.team_id = t.id and s.deleted_at is null
    left join championships ch_s on ch_s.id = s.championship_id and ch_s.deleted_at is null
    left join championships ch_t on ch_t.id = t.championship_id and ch_t.deleted_at is null
    where t.deleted_at is null
      and (
        t.owner_user_id = ${user.userId}
        or ch_s.owner_id = ${user.userId}
        or ch_t.owner_id = ${user.userId}
      )
    order by t.id, t.name asc
  `;
  return c.json(
    rows
      .map(mapTeam)
      .sort((a, b) => String(a.name).localeCompare(String(b.name), 'pt-BR')),
  );
});

api.get('/teams/:id', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  if (!(await assertTeamAccess(db, user, id))) {
    return c.json({ message: 'Você só pode ver times da sua organização ou o seu time.' }, 403);
  }
  const rows = await db`select * from teams where id = ${id} and deleted_at is null limit 1`;
  if (!rows.length) return c.json(null, 404);
  const t = rows[0];
  const players = await db`select * from players where team_id = ${id} and deleted_at is null order by number asc`;
  const coaches = await db`select * from coaches where team_id = ${id} and deleted_at is null`;
  const staff = await db`select * from staff_members where team_id = ${id} and deleted_at is null order by name`;
  return c.json({
    id: t.id,
    name: t.name,
    shortName: t.short_name,
    shieldUrl: t.shield_url,
    championshipId: t.championship_id,
    groupId: t.group_id,
    players: players.map((p) => mapPlayerRow(p)),
    coaches: coaches.map((x) => ({ id: x.id, name: x.name })),
    staff: staff.map((s) => ({ id: s.id, name: s.name, role: s.role })),
  });
});

api.post('/teams', async (c) => {
  const body = await c.req.json<{
    name: string;
    shortName: string;
    championshipId?: string | null;
    shieldUrl?: string;
    groupId?: string;
  }>();
  const db = c.get('sql');
  const user = c.get('user');
  if (!body.name?.trim() || !body.shortName?.trim()) {
    return c.json({ message: 'Nome e sigla são obrigatórios.' }, 400);
  }

  // Conta de time: cria o próprio time (sem campeonato). Depois vincula com o código.
  if (user.role === 'TEAM') {
    if (user.teamId) {
      return c.json({ message: 'Você já possui um time. Edite em Meu time ou entre no torneio com o código.' }, 409);
    }
    const id = uuid();
    const now = new Date().toISOString();
    await db`
      insert into teams (id, name, short_name, shield_url, championship_id, group_id, created_at, updated_at)
      values (${id}, ${body.name.trim()}, ${body.shortName.trim()}, ${body.shieldUrl ?? null}, null, null, ${now}, ${now})
    `;
    await db`update users set team_id = ${id}, updated_at = ${now} where id = ${user.userId}`;
    const accessToken = await signToken(c.env.JWT_SECRET, {
      userId: user.userId,
      email: user.email,
      role: user.role,
      teamId: id,
    });
    return c.json(
      { id, name: body.name.trim(), shortName: body.shortName.trim(), shieldUrl: body.shieldUrl, championshipId: null, accessToken },
      201,
    );
  }

  const denied = requireOrg(c);
  if (denied) return denied;
  await ensureTeamOwnerColumn(db);

  const championshipId = body.championshipId || null;
  if (championshipId) {
    const ownerErr = await assertChampionshipOwner(db, user, championshipId);
    if (ownerErr) return c.json(ownerErr, 403);
    const champs = await db`select owner_id from championships where id = ${championshipId} and deleted_at is null limit 1`;
    if (!champs.length) return c.json({ message: 'Campeonato não encontrado.' }, 404);
    const quotaErr = await assertOwnerCanAddTeam(db, String(champs[0].owner_id));
    if (quotaErr) return c.json(quotaErr, 403);
  }

  const id = uuid();
  const now = new Date().toISOString();
  await db`
    insert into teams (id, name, short_name, shield_url, championship_id, group_id, owner_user_id, created_at, updated_at)
    values (${id}, ${body.name.trim()}, ${body.shortName.trim()}, ${body.shieldUrl ?? null}, ${championshipId}, ${body.groupId ?? null}, ${user.userId}, ${now}, ${now})
  `;
  if (championshipId) {
    await db`
      insert into standings (id, team_id, championship_id, created_at, updated_at)
      values (${uuid()}, ${id}, ${championshipId}, ${now}, ${now})
      on conflict do nothing
    `;
  }
  return c.json(
    {
      id,
      name: body.name.trim(),
      shortName: body.shortName.trim(),
      shieldUrl: body.shieldUrl,
      championshipId,
    },
    201,
  );
});

api.patch('/teams/:id', async (c) => {
  const user = c.get('user');
  const id = c.req.param('id');
  const db = c.get('sql');
  if (user.role === 'TEAM' && user.teamId !== id) {
    return c.json({ message: 'Você só pode editar o seu próprio time.' }, 403);
  }
  if (user.role !== 'TEAM' && !isOrg(user)) {
    return c.json({ message: 'Sem permissão.' }, 403);
  }
  if (!(await assertTeamAccess(db, user, id))) {
    return c.json({ message: 'Você só edita times da sua organização.' }, 403);
  }
  const body = await c.req.json<Record<string, unknown>>();
  // championshipId nunca muda via patch — evita misturar dados entre torneios
  const now = new Date().toISOString();
  await db`
    update teams set
      name = coalesce(${(body.name as string) ?? null}, name),
      short_name = coalesce(${(body.shortName as string) ?? null}, short_name),
      shield_url = coalesce(${(body.shieldUrl as string) ?? null}, shield_url),
      group_id = coalesce(${user.role === 'TEAM' ? null : ((body.groupId as string) ?? null)}, group_id),
      updated_at = ${now}
    where id = ${id}
  `;
  const rows = await db`select * from teams where id = ${id} limit 1`;
  const t = rows[0];
  return c.json({
    id: t.id,
    name: t.name,
    shortName: t.short_name,
    shieldUrl: t.shield_url,
    championshipId: t.championship_id,
  });
});

api.delete('/teams/:id', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  if (!(await assertTeamAccess(db, user, id))) {
    return c.json({ message: 'Você só remove times da sua organização.' }, 403);
  }
  const now = new Date().toISOString();
  await db`update teams set deleted_at = ${now} where id = ${id}`;
  await db`update standings set deleted_at = ${now} where team_id = ${id}`;
  return c.json({ message: 'Time removido do campeonato' });
});

function mapPlayerRow(p: Record<string, unknown>) {
  return {
    id: p.id,
    name: p.name,
    number: p.number,
    position: p.position,
    photoUrl: p.photo_url ?? null,
    teamId: p.team_id,
    championshipId: p.championship_id ?? null,
    categoryId: p.category_id ?? null,
    birthDate: p.birth_date ? String(p.birth_date).slice(0, 10) : null,
    documentType: p.document_type ?? null,
    documentNumber: p.document_number ?? null,
    guardianName: p.guardian_name ?? null,
    guardianCpf: p.guardian_cpf ?? null,
    guardianPhone: p.guardian_phone ?? null,
    guardianEmail: p.guardian_email ?? null,
    registrationNumber: p.registration_number ?? null,
    registrationStatus: p.registration_status ?? null,
    qrToken: p.qr_token ?? null,
    ageAtReference: p.age_at_reference ?? null,
  };
}

function onlyDigits(v: string) {
  return String(v || '').replace(/\D/g, '');
}

function parseDateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value).trim());
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function randomToken(bytes = 24) {
  const arr = crypto.getRandomValues(new Uint8Array(bytes));
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- Players / Coaches / Staff ----
api.get('/players', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const teamIdQuery = c.req.query('teamId');
  const teamId = user.role === 'TEAM' ? user.teamId : teamIdQuery;
  if (user.role === 'TEAM' && !teamId) return c.json([]);
  if (teamId) {
    if (!(await assertTeamAccess(db, user, teamId))) {
      return c.json({ message: 'Sem permissão para ver atletas deste time.' }, 403);
    }
    const rows = await db`select * from players where deleted_at is null and team_id = ${teamId} order by number asc`;
    return c.json(rows.map((p) => mapPlayerRow(p)));
  }
  if (user.role === 'ADMIN') {
    const rows = await db`select * from players where deleted_at is null order by number asc`;
    return c.json(rows.map((p) => mapPlayerRow(p)));
  }
  // Organização: só atletas dos times dos seus campeonatos
  const rows = await db`
    select p.* from players p
    join teams t on t.id = p.team_id
    join championships ch on ch.id = t.championship_id
    where p.deleted_at is null and t.deleted_at is null and ch.deleted_at is null and ch.owner_id = ${user.userId}
    order by p.number asc
  `;
  return c.json(rows.map((p) => mapPlayerRow(p)));
});

api.post('/players', async (c) => {
  const body = await c.req.json<{
    name: string;
    number: number;
    position: string;
    teamId: string;
    photoUrl?: string;
    birthDate?: string;
    documentType?: 'CPF' | 'RG';
    documentNumber?: string;
    guardianName?: string;
    guardianCpf?: string;
    guardianPhone?: string;
    guardianEmail?: string;
  }>();
  const user = c.get('user');
  const teamId = user.role === 'TEAM' ? user.teamId! : body.teamId;
  if (!(await assertTeamAccess(c.get('sql'), user, teamId))) {
    return c.json({ message: 'Você só pode cadastrar atletas do seu time.' }, 403);
  }
  const db = c.get('sql');
  if (!body.name?.trim()) return c.json({ message: 'Nome obrigatório.' }, 400);

  const teams = await db`select * from teams where id = ${teamId} and deleted_at is null limit 1`;
  if (!teams.length) return c.json({ message: 'Time não encontrado.' }, 404);
  const team = teams[0];
  const championshipId = team.championship_id ? String(team.championship_id) : null;

  let birth: string | null = parseDateOnly(body.birthDate);
  let ageAtReference: number | null = null;
  let categoryId: string | null = team.category_id ? String(team.category_id) : null;
  let ageMin = 9;
  let ageMax = 15;
  let refDate = new Date().toISOString().slice(0, 10);

  if (championshipId) {
    const champs = await db`select * from championships where id = ${championshipId} and deleted_at is null limit 1`;
    if (champs.length) {
      const ch = champs[0];
      ageMin = Number(ch.age_min ?? 9);
      ageMax = Number(ch.age_max ?? 15);
      refDate =
        parseDateOnly(ch.age_reference_date ? String(ch.age_reference_date) : null) ||
        parseDateOnly(ch.start_date ? String(ch.start_date) : null) ||
        refDate;
    }
  }

  if (birth) {
    ageAtReference = ageOnReference(birth, refDate);
    if (ageAtReference < ageMin || ageAtReference > ageMax) {
      return c.json({
        message: `Idade ${ageAtReference} fora da faixa permitida (${ageMin}–${ageMax}) na data de referência.`,
      }, 400);
    }
    if (championshipId) {
      const cats = await db`
        select id, age_min, age_max from categories
        where championship_id = ${championshipId} and deleted_at is null
      `.catch(() => []);
      const match = (cats || []).find(
        (x: Record<string, unknown>) =>
          ageAtReference! >= Number(x.age_min) && ageAtReference! <= Number(x.age_max),
      );
      if (match) categoryId = String(match.id);
    }
  }

  const docType = body.documentType === 'RG' ? 'RG' : body.documentType === 'CPF' ? 'CPF' : null;
  const docNumber = body.documentNumber ? onlyDigits(body.documentNumber) : null;
  if (docNumber && championshipId) {
    const dup = await db`
      select id from players
      where championship_id = ${championshipId} and deleted_at is null
        and document_number = ${docNumber}
        and coalesce(registration_status, 'PENDING') <> 'REJECTED'
      limit 1
    `;
    if (dup.length) return c.json({ message: 'Atleta já inscrito nesta competição com este documento.' }, 409);
  }

  const id = uuid();
  const now = new Date().toISOString();
  const qrToken = randomToken(24);
  let registrationNumber: string | null = null;
  if (championshipId) {
    const [cnt] = await db`
      select count(*)::int as c from players
      where championship_id = ${championshipId} and deleted_at is null
    `.catch(() => [{ c: 0 }]);
    registrationNumber = `LC-${championshipId.slice(0, 4).toUpperCase()}-${String(Number(cnt?.c || 0) + 1).padStart(4, '0')}`;
  }

  await db`
    insert into players (
      id, name, number, position, photo_url, team_id, championship_id, category_id,
      birth_date, document_type, document_number,
      guardian_name, guardian_cpf, guardian_phone, guardian_email,
      registration_number, registration_status, qr_token, age_at_reference,
      created_at, updated_at
    ) values (
      ${id}, ${body.name.trim()}, ${body.number || 0}, ${body.position || 'ATLETA'}, ${body.photoUrl ?? null},
      ${teamId}, ${championshipId}, ${categoryId},
      ${birth}, ${docType}, ${docNumber},
      ${body.guardianName?.trim() || null}, ${body.guardianCpf ? onlyDigits(body.guardianCpf) : null},
      ${body.guardianPhone || null}, ${body.guardianEmail || null},
      ${registrationNumber}, ${championshipId ? 'PENDING' : null}, ${championshipId ? qrToken : null}, ${ageAtReference},
      ${now}, ${now}
    )
  `;
  const rows = await db`select * from players where id = ${id} limit 1`;
  return c.json(mapPlayerRow(rows[0]), 201);
});

api.patch('/players/:id', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const existing = await db`select * from players where id = ${c.req.param('id')} and deleted_at is null limit 1`;
  if (!existing.length) return c.json(null, 404);
  if (!(await assertTeamAccess(db, user, String(existing[0].team_id)))) {
    return c.json({ message: 'Você só pode editar atletas do seu time.' }, 403);
  }
  const body = await c.req.json<Record<string, unknown>>();
  const birth = parseDateOnly(body.birthDate as string);
  let ageAtReference = existing[0].age_at_reference as number | null;
  let categoryId = (body.categoryId as string) || null;

  if (birth && existing[0].championship_id) {
    const champs = await db`
      select age_min, age_max, age_reference_date, start_date from championships
      where id = ${existing[0].championship_id} limit 1
    `;
    if (champs.length) {
      const ref =
        parseDateOnly(champs[0].age_reference_date ? String(champs[0].age_reference_date) : null) ||
        parseDateOnly(champs[0].start_date ? String(champs[0].start_date) : null) ||
        new Date().toISOString().slice(0, 10);
      ageAtReference = ageOnReference(birth, ref);
      const ageMin = Number(champs[0].age_min ?? 9);
      const ageMax = Number(champs[0].age_max ?? 15);
      if (ageAtReference < ageMin || ageAtReference > ageMax) {
        return c.json({ message: `Idade ${ageAtReference} fora da faixa (${ageMin}–${ageMax}).` }, 400);
      }
      const cats = await db`
        select id, age_min, age_max from categories
        where championship_id = ${existing[0].championship_id} and deleted_at is null
      `.catch(() => []);
      const match = (cats || []).find(
        (x: Record<string, unknown>) =>
          ageAtReference! >= Number(x.age_min) && ageAtReference! <= Number(x.age_max),
      );
      if (match) categoryId = String(match.id);
    }
  }

  await db`
    update players set
      name = coalesce(${(body.name as string) ?? null}, name),
      number = coalesce(${(body.number as number) ?? null}, number),
      position = coalesce(${(body.position as string) ?? null}, position),
      photo_url = coalesce(${(body.photoUrl as string) ?? null}, photo_url),
      birth_date = coalesce(${birth}, birth_date),
      document_type = coalesce(${(body.documentType as string) ?? null}, document_type),
      document_number = coalesce(${body.documentNumber != null ? onlyDigits(String(body.documentNumber)) : null}, document_number),
      guardian_name = coalesce(${(body.guardianName as string) ?? null}, guardian_name),
      guardian_cpf = coalesce(${body.guardianCpf != null ? onlyDigits(String(body.guardianCpf)) : null}, guardian_cpf),
      guardian_phone = coalesce(${(body.guardianPhone as string) ?? null}, guardian_phone),
      guardian_email = coalesce(${(body.guardianEmail as string) ?? null}, guardian_email),
      category_id = coalesce(${categoryId}, category_id),
      age_at_reference = coalesce(${ageAtReference}, age_at_reference),
      updated_at = ${new Date().toISOString()}
    where id = ${c.req.param('id')}
  `;
  const rows = await db`select * from players where id = ${c.req.param('id')} limit 1`;
  return c.json(mapPlayerRow(rows[0]));
});

api.delete('/players/:id', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const existing = await db`select * from players where id = ${c.req.param('id')} and deleted_at is null limit 1`;
  if (!existing.length) return c.json(null, 404);
  if (!(await assertTeamAccess(db, user, String(existing[0].team_id)))) {
    return c.json({ message: 'Você só pode excluir atletas do seu time.' }, 403);
  }
  await db`update players set deleted_at = ${new Date().toISOString()} where id = ${c.req.param('id')}`;
  return c.json({ message: 'Atleta excluído' });
});

api.get('/coaches', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const teamIdQuery = c.req.query('teamId');
  const teamId = user.role === 'TEAM' ? user.teamId : teamIdQuery;
  if (user.role === 'TEAM' && !teamId) return c.json([]);
  if (teamId) {
    if (!(await assertTeamAccess(db, user, teamId))) {
      return c.json({ message: 'Sem permissão para ver a comissão deste time.' }, 403);
    }
    const rows = await db`select * from coaches where deleted_at is null and team_id = ${teamId}`;
    return c.json(rows.map((x) => ({ id: x.id, name: x.name, teamId: x.team_id })));
  }
  if (user.role === 'ADMIN') {
    const rows = await db`select * from coaches where deleted_at is null`;
    return c.json(rows.map((x) => ({ id: x.id, name: x.name, teamId: x.team_id })));
  }
  const rows = await db`
    select c.* from coaches c
    join teams t on t.id = c.team_id
    join championships ch on ch.id = t.championship_id
    where c.deleted_at is null and t.deleted_at is null and ch.deleted_at is null and ch.owner_id = ${user.userId}
  `;
  return c.json(rows.map((x) => ({ id: x.id, name: x.name, teamId: x.team_id })));
});

api.post('/coaches', async (c) => {
  const body = await c.req.json<{ name: string; teamId: string }>();
  const user = c.get('user');
  const teamId = user.role === 'TEAM' ? user.teamId! : body.teamId;
  if (!(await assertTeamAccess(c.get('sql'), user, teamId))) {
    return c.json({ message: 'Você só pode cadastrar comissão do seu time.' }, 403);
  }
  const db = c.get('sql');
  const id = uuid();
  const now = new Date().toISOString();
  await db`insert into coaches (id, name, team_id, created_at, updated_at) values (${id}, ${body.name}, ${teamId}, ${now}, ${now})`;
  return c.json({ id, name: body.name, teamId }, 201);
});

api.patch('/coaches/:id', async (c) => {
  const body = await c.req.json<{ name?: string }>();
  const db = c.get('sql');
  await db`update coaches set name = coalesce(${body.name ?? null}, name), updated_at = ${new Date().toISOString()} where id = ${c.req.param('id')}`;
  return c.json({ id: c.req.param('id'), ...body });
});

api.delete('/coaches/:id', async (c) => {
  const db = c.get('sql');
  await db`update coaches set deleted_at = ${new Date().toISOString()} where id = ${c.req.param('id')}`;
  return c.json({ message: 'Técnico excluído' });
});

api.get('/staff', async (c) => {
  const db = c.get('sql');
  const teamId = c.req.query('teamId');
  const rows = teamId
    ? await db`select * from staff_members where deleted_at is null and team_id = ${teamId} order by name`
    : await db`select * from staff_members where deleted_at is null order by name`;
  return c.json(rows.map((s) => ({ id: s.id, name: s.name, role: s.role, teamId: s.team_id })));
});

api.post('/staff', async (c) => {
  const body = await c.req.json<{ name: string; teamId: string; role?: string }>();
  const db = c.get('sql');
  const id = uuid();
  const now = new Date().toISOString();
  const role = body.role || 'OTHER';
  await db`
    insert into staff_members (id, name, role, team_id, created_at, updated_at)
    values (${id}, ${body.name}, ${role}::"StaffRole", ${body.teamId}, ${now}, ${now})
  `;
  return c.json({ id, name: body.name, role, teamId: body.teamId }, 201);
});

// ---- Matches + standings recalc ----
async function recalculateStandings(db: Sql, championshipId: string) {
  const teams = await listTeamsInChampionship(db, championshipId);
  const finished = await db`
    select m.home_team_id, m.away_team_id, m.home_score, m.away_score
    from matches m
    join rounds r on r.id = m.round_id
    where r.championship_id = ${championshipId}
      and m.deleted_at is null and m.status = 'FINISHED'::"MatchStatus"
      and m.home_score is not null and m.away_score is not null
  `;
  const table = new Map<string, { played: number; wins: number; draws: number; losses: number; goalsFor: number; goalsAgainst: number; points: number }>();
  for (const t of teams) table.set(String(t.id), { played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, points: 0 });
  for (const m of finished) {
    const home = table.get(String(m.home_team_id));
    const away = table.get(String(m.away_team_id));
    if (!home || !away) continue;
    const hs = Number(m.home_score);
    const as = Number(m.away_score);
    home.played++; away.played++;
    home.goalsFor += hs; home.goalsAgainst += as;
    away.goalsFor += as; away.goalsAgainst += hs;
    if (hs > as) { home.wins++; home.points += 3; away.losses++; }
    else if (hs < as) { away.wins++; away.points += 3; home.losses++; }
    else { home.draws++; away.draws++; home.points++; away.points++; }
  }
  const now = new Date().toISOString();
  for (const [teamId, s] of table) {
    await db`
      insert into standings (id, team_id, championship_id, played, wins, draws, losses, goals_for, goals_against, points, created_at, updated_at)
      values (${uuid()}, ${teamId}, ${championshipId}, ${s.played}, ${s.wins}, ${s.draws}, ${s.losses}, ${s.goalsFor}, ${s.goalsAgainst}, ${s.points}, ${now}, ${now})
      on conflict (team_id, championship_id) do update set
        played = ${s.played}, wins = ${s.wins}, draws = ${s.draws}, losses = ${s.losses},
        goals_for = ${s.goalsFor}, goals_against = ${s.goalsAgainst}, points = ${s.points},
        updated_at = ${now}, deleted_at = null
    `;
  }
}

api.get('/matches', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const championshipId = c.req.query('championshipId');
  const roundNumber = c.req.query('roundNumber');
  if (!championshipId) {
    if (user.role === 'TEAM' && user.teamId) {
      const rows = await db`
        select m.*, r.number as round_number, r.championship_id,
          json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url, 'championshipId', ht.championship_id) as home_team,
          json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url, 'championshipId', at.championship_id) as away_team
        from matches m
        join rounds r on r.id = m.round_id
        join teams ht on ht.id = m.home_team_id
        join teams at on at.id = m.away_team_id
        where m.deleted_at is null
          and (
            exists (
              select 1 from standings s
              where s.team_id = ${user.teamId} and s.championship_id = r.championship_id and s.deleted_at is null
            )
            or exists (
              select 1 from teams myt
              where myt.id = ${user.teamId} and myt.championship_id = r.championship_id and myt.deleted_at is null
            )
          )
        order by m.scheduled_at asc
      `;
      return c.json(
        rows.map((m) => ({
          id: m.id,
          homeTeamId: m.home_team_id,
          awayTeamId: m.away_team_id,
          homeScore: m.home_score,
          awayScore: m.away_score,
          status: m.status,
          scheduledAt: m.scheduled_at,
          roundId: m.round_id,
          roundNumber: m.round_number,
          championshipId: m.championship_id,
          homeTeam: m.home_team,
          awayTeam: m.away_team,
          venue: m.venue,
          referee: m.referee,
        })),
      );
    }
    if (user.role === 'ORGANIZER') {
      const rows = await db`
        select m.*, r.number as round_number, r.championship_id,
          json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url, 'championshipId', ht.championship_id) as home_team,
          json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url, 'championshipId', at.championship_id) as away_team
        from matches m
        join rounds r on r.id = m.round_id
        join championships ch on ch.id = r.championship_id
        join teams ht on ht.id = m.home_team_id
        join teams at on at.id = m.away_team_id
        where m.deleted_at is null and ch.owner_id = ${user.userId} and ch.deleted_at is null
        order by m.scheduled_at asc
      `;
      return c.json(
        rows.map((m) => ({
          id: m.id,
          homeTeamId: m.home_team_id,
          awayTeamId: m.away_team_id,
          homeScore: m.home_score,
          awayScore: m.away_score,
          status: m.status,
          scheduledAt: m.scheduled_at,
          roundId: m.round_id,
          roundNumber: m.round_number,
          championshipId: m.championship_id,
          homeTeam: m.home_team,
          awayTeam: m.away_team,
          venue: m.venue,
          referee: m.referee,
        })),
      );
    }
  } else if (user.role === 'ORGANIZER' && !(await championshipOwnedBy(db, user, championshipId))) {
    return c.json({ message: 'Campeonato de outra organização.' }, 403);
  }
  const rows = championshipId
    ? await db`
        select m.*, r.number as round_number, r.championship_id,
          json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url, 'championshipId', ht.championship_id) as home_team,
          json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url, 'championshipId', at.championship_id) as away_team
        from matches m
        join rounds r on r.id = m.round_id
        join teams ht on ht.id = m.home_team_id
        join teams at on at.id = m.away_team_id
        where m.deleted_at is null and r.championship_id = ${championshipId}
          and (${roundNumber ?? null}::int is null or r.number = ${roundNumber ? Number(roundNumber) : null})
        order by m.scheduled_at asc
      `
    : await db`
        select m.*, r.number as round_number, r.championship_id,
          json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url, 'championshipId', ht.championship_id) as home_team,
          json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url, 'championshipId', at.championship_id) as away_team
        from matches m
        join rounds r on r.id = m.round_id
        join teams ht on ht.id = m.home_team_id
        join teams at on at.id = m.away_team_id
        where m.deleted_at is null
        order by m.scheduled_at asc
      `;
  return c.json(
    rows.map((m) => ({
      id: m.id,
      homeTeamId: m.home_team_id,
      awayTeamId: m.away_team_id,
      homeScore: m.home_score,
      awayScore: m.away_score,
      status: m.status,
      scheduledAt: m.scheduled_at,
      roundId: m.round_id,
      roundNumber: m.round_number,
      championshipId: m.championship_id,
      homeTeam: m.home_team,
      awayTeam: m.away_team,
      venue: m.venue,
      referee: m.referee,
    })),
  );
});

api.get('/matches/:id', async (c) => {
  const db = c.get('sql');
  const rows = await db`
    select m.*, r.championship_id, r.number as round_number,
      json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url) as home_team,
      json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url) as away_team
    from matches m
    join teams ht on ht.id = m.home_team_id
    join teams at on at.id = m.away_team_id
    join rounds r on r.id = m.round_id
    where m.id = ${c.req.param('id')} and m.deleted_at is null
  `;
  if (!rows.length) return c.json(null, 404);
  const m = rows[0];
  return c.json({
    id: m.id,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    homeScore: m.home_score,
    awayScore: m.away_score,
    status: m.status,
    scheduledAt: m.scheduled_at,
    roundId: m.round_id,
    roundNumber: m.round_number,
    championshipId: m.championship_id,
    homeTeam: m.home_team,
    awayTeam: m.away_team,
  });
});

api.post('/matches', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const body = await c.req.json<{
    homeTeamId: string;
    awayTeamId: string;
    championshipId: string;
    scheduledAt: string;
    homeScore?: number;
    awayScore?: number;
    status?: string;
    roundNumber?: number;
  }>();
  const db = c.get('sql');
  const user = c.get('user');
  const ownerErr = await assertChampionshipOwner(db, user, body.championshipId);
  if (ownerErr) return c.json(ownerErr, 403);
  if (body.homeTeamId === body.awayTeamId) {
    return c.json({ message: 'Mandante e visitante devem ser times diferentes.' }, 400);
  }
  const homeOk = await teamInChampionship(db, body.homeTeamId, body.championshipId);
  const awayOk = await teamInChampionship(db, body.awayTeamId, body.championshipId);
  if (!homeOk || !awayOk) {
    return c.json({ message: 'Os times devem pertencer a este campeonato.' }, 400);
  }
  const roundNumber = body.roundNumber ?? 1;
  let rounds = await db`
    select * from rounds where championship_id = ${body.championshipId} and number = ${roundNumber} and deleted_at is null limit 1
  `;
  if (!rounds.length) {
    const rid = uuid();
    const now = new Date().toISOString();
    await db`
      insert into rounds (id, number, name, stage, championship_id, created_at, updated_at)
      values (${rid}, ${roundNumber}, ${`Rodada ${roundNumber}`}, 'LEAGUE'::"BracketStage", ${body.championshipId}, ${now}, ${now})
    `;
    rounds = await db`select * from rounds where id = ${rid}`;
  }
  const status =
    body.status ||
    (body.homeScore != null && body.awayScore != null ? 'FINISHED' : 'SCHEDULED');
  const id = uuid();
  const now = new Date().toISOString();
  await db`
    insert into matches (id, home_team_id, away_team_id, home_score, away_score, status, scheduled_at, round_id, created_at, updated_at)
    values (${id}, ${body.homeTeamId}, ${body.awayTeamId}, ${body.homeScore ?? null}, ${body.awayScore ?? null},
      ${status}::"MatchStatus", ${body.scheduledAt}, ${rounds[0].id}, ${now}, ${now})
  `;
  await db`insert into match_sheets (id, match_id, created_at, updated_at) values (${uuid()}, ${id}, ${now}, ${now})`;
  if (status === 'FINISHED') await recalculateStandings(db, body.championshipId);
  return c.json({ id, ...body, status, roundId: rounds[0].id }, 201);
});

api.patch('/matches/:id', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const body = await c.req.json<Record<string, unknown>>();
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  const existing = await db`
    select m.*, r.championship_id from matches m join rounds r on r.id = m.round_id where m.id = ${id} limit 1
  `;
  if (!existing.length) return c.json(null, 404);
  const ownerErr = await assertChampionshipOwner(db, user, String(existing[0].championship_id));
  if (ownerErr) return c.json(ownerErr, 403);
  const champId = String(existing[0].championship_id);
  const nextHome = (body.homeTeamId as string) || String(existing[0].home_team_id);
  const nextAway = (body.awayTeamId as string) || String(existing[0].away_team_id);
  if (nextHome === nextAway) {
    return c.json({ message: 'Mandante e visitante devem ser times diferentes.' }, 400);
  }
  if (body.homeTeamId) {
    if (!(await teamInChampionship(db, body.homeTeamId as string, champId))) {
      return c.json({ message: 'Mandante deve ser deste campeonato.' }, 400);
    }
  }
  if (body.awayTeamId) {
    if (!(await teamInChampionship(db, body.awayTeamId as string, champId))) {
      return c.json({ message: 'Visitante deve ser deste campeonato.' }, 400);
    }
  }
  const nextStatus =
    (body.status as string) ||
    (body.homeScore != null && body.awayScore != null ? 'FINISHED' : null);
  await db`
    update matches set
      home_team_id = coalesce(${(body.homeTeamId as string) ?? null}, home_team_id),
      away_team_id = coalesce(${(body.awayTeamId as string) ?? null}, away_team_id),
      home_score = coalesce(${(body.homeScore as number) ?? null}, home_score),
      away_score = coalesce(${(body.awayScore as number) ?? null}, away_score),
      status = coalesce(${nextStatus}::"MatchStatus", status),
      scheduled_at = coalesce(${(body.scheduledAt as string) ?? null}, scheduled_at),
      updated_at = ${new Date().toISOString()}
    where id = ${id}
  `;
  await recalculateStandings(db, String(existing[0].championship_id));
  return c.json({ id, ...body, status: nextStatus || existing[0].status });
});

api.delete('/matches/:id', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const db = c.get('sql');
  const user = c.get('user');
  const existing = await db`
    select m.id, r.championship_id from matches m join rounds r on r.id = m.round_id where m.id = ${c.req.param('id')} limit 1
  `;
  if (!existing.length) return c.json({ message: 'Partida não encontrada' }, 404);
  const ownerErr = await assertChampionshipOwner(db, user, String(existing[0].championship_id));
  if (ownerErr) return c.json(ownerErr, 403);
  await db`update matches set deleted_at = ${new Date().toISOString()} where id = ${c.req.param('id')}`;
  await recalculateStandings(db, String(existing[0].championship_id));
  return c.json({ message: 'Partida excluída' });
});

api.get('/matches/:id/sheet', async (c) => {
  const db = c.get('sql');
  const id = c.req.param('id');
  const rows = await db`
    select m.*,
      json_build_object('id', ht.id, 'name', ht.name, 'shortName', ht.short_name, 'shieldUrl', ht.shield_url, 'players',
        (select coalesce(json_agg(json_build_object('id', p.id, 'number', p.number, 'name', p.name, 'position', p.position) order by p.number), '[]')
         from players p where p.team_id = ht.id and p.deleted_at is null)
      ) as home_team,
      json_build_object('id', at.id, 'name', at.name, 'shortName', at.short_name, 'shieldUrl', at.shield_url, 'players',
        (select coalesce(json_agg(json_build_object('id', p.id, 'number', p.number, 'name', p.name, 'position', p.position) order by p.number), '[]')
         from players p where p.team_id = at.id and p.deleted_at is null)
      ) as away_team,
      json_build_object('id', r.id, 'number', r.number, 'championshipId', r.championship_id) as round
    from matches m
    join teams ht on ht.id = m.home_team_id
    join teams at on at.id = m.away_team_id
    join rounds r on r.id = m.round_id
    where m.id = ${id} and m.deleted_at is null
  `;
  if (!rows.length) return c.json({ message: 'Partida não encontrada' }, 404);
  let sheets = await db`select * from match_sheets where match_id = ${id} and deleted_at is null limit 1`;
  if (!sheets.length) {
    const sid = uuid();
    const now = new Date().toISOString();
    await db`insert into match_sheets (id, match_id, created_at, updated_at) values (${sid}, ${id}, ${now}, ${now})`;
    sheets = await db`select * from match_sheets where id = ${sid}`;
  }
  const events = await db`
    select e.*,
      json_build_object('id', p.id, 'name', p.name, 'number', p.number) as player,
      case when ap.id is null then null else json_build_object('id', ap.id, 'name', ap.name, 'number', ap.number) end as related_player
    from match_events e
    join players p on p.id = e.player_id
    left join players ap on ap.id = e.related_player_id
    where e.match_id = ${id} and e.deleted_at is null
    order by e.minute asc, e.created_at asc
  `;
  const goals = await db`
    select g.*, json_build_object('id', p.id, 'name', p.name) as player
    from goals g join players p on p.id = g.player_id
    where g.match_id = ${id} and g.deleted_at is null
  `;
  const m = rows[0];
  return c.json({
    id: m.id,
    homeTeamId: m.home_team_id,
    awayTeamId: m.away_team_id,
    homeScore: m.home_score,
    awayScore: m.away_score,
    status: m.status,
    scheduledAt: m.scheduled_at,
    venue: m.venue,
    referee: m.referee,
    homeTeam: m.home_team,
    awayTeam: m.away_team,
    round: m.round,
    events: events.map((e) => ({
      id: e.id,
      type: e.event_type,
      minute: e.minute,
      teamId: e.team_id,
      playerId: e.player_id,
      relatedPlayerId: e.related_player_id,
      player: e.player,
      relatedPlayer: e.related_player,
    })),
    goals,
    sheet: sheets[0],
  });
});

api.patch('/matches/:id/sheet', async (c) => {
  const user = c.get('user');
  const denied = requireOrg(c);
  if (denied) return denied;
  const body = await c.req.json<{
    notes?: string;
    homeScore?: number | null;
    awayScore?: number | null;
    status?: string;
    events?: Array<{
      type: string;
      teamId: string;
      playerId: string;
      minute?: number;
      relatedPlayerId?: string | null;
    }>;
  }>();
  const db = c.get('sql');
  const id = c.req.param('id');
  const existing = await db`
    select m.*, r.championship_id
    from matches m join rounds r on r.id = m.round_id
    where m.id = ${id} and m.deleted_at is null
    limit 1
  `;
  if (!existing.length) return c.json({ message: 'Partida não encontrada' }, 404);
  const ownerErr = await assertChampionshipOwner(db, user, String(existing[0].championship_id));
  if (ownerErr) return c.json(ownerErr, 403);

  const now = new Date().toISOString();
  const champId = String(existing[0].championship_id);

  if (Array.isArray(body.events)) {
    const allowed = new Set(['GOAL', 'ASSIST', 'YELLOW', 'RED']);
    for (const ev of body.events) {
      if (!allowed.has(String(ev.type || '').toUpperCase())) {
        return c.json({ message: `Tipo de evento inválido: ${ev.type}` }, 400);
      }
      if (![existing[0].home_team_id, existing[0].away_team_id].includes(ev.teamId)) {
        return c.json({ message: 'Evento deve ser de um dos times da partida.' }, 400);
      }
    }
    await db`update match_events set deleted_at = ${now}, updated_at = ${now} where match_id = ${id} and deleted_at is null`;
    await db`update goals set deleted_at = ${now}, updated_at = ${now} where match_id = ${id} and deleted_at is null`;
    for (const ev of body.events) {
      const type = String(ev.type).toUpperCase();
      const minute = Number(ev.minute ?? 0);
      const related =
        type === 'GOAL' && ev.relatedPlayerId && ev.relatedPlayerId !== ev.playerId
          ? ev.relatedPlayerId
          : null;
      const eid = uuid();
      await db`
        insert into match_events (id, match_id, team_id, player_id, event_type, minute, related_player_id, created_at, updated_at)
        values (${eid}, ${id}, ${ev.teamId}, ${ev.playerId}, ${type}, ${minute}, ${related}, ${now}, ${now})
      `;
      if (type === 'GOAL') {
        await db`
          insert into goals (id, minute, player_id, match_id, created_at, updated_at)
          values (${uuid()}, ${minute}, ${ev.playerId}, ${id}, ${now}, ${now})
        `;
      }
    }
  }

  const nextStatus =
    body.status ||
    (body.homeScore != null && body.awayScore != null ? 'FINISHED' : null);

  await db`
    update matches set
      home_score = coalesce(${body.homeScore ?? null}, home_score),
      away_score = coalesce(${body.awayScore ?? null}, away_score),
      status = coalesce(${nextStatus}::"MatchStatus", status),
      updated_at = ${now}
    where id = ${id}
  `;

  const eventsJson = Array.isArray(body.events) ? JSON.stringify(body.events) : null;
  await db`
    insert into match_sheets (id, match_id, notes, events_json, created_at, updated_at)
    values (${uuid()}, ${id}, ${body.notes ?? null}, ${eventsJson}, ${now}, ${now})
    on conflict (match_id) do update set
      notes = coalesce(${body.notes ?? null}, match_sheets.notes),
      events_json = coalesce(${eventsJson}, match_sheets.events_json),
      updated_at = ${now}
  `;

  if (nextStatus === 'FINISHED' || body.homeScore != null || body.awayScore != null || Array.isArray(body.events)) {
    await recalculateStandings(db, champId);
  }

  const sheets = await db`select * from match_sheets where match_id = ${id} limit 1`;
  return c.json({ message: 'Súmula salva.', sheet: sheets[0] });
});

// ---- Standings / stats / rounds / reports ----
api.get('/standings', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  const championshipId = c.req.query('championshipId');
  if (championshipId && user.role === 'ORGANIZER' && !(await championshipOwnedBy(db, user, championshipId))) {
    return c.json({ message: 'Campeonato de outra organização.' }, 403);
  }
  const rows = championshipId
    ? await db`
        select s.*, t.name as team_name from standings s
        join teams t on t.id = s.team_id
        where s.deleted_at is null and s.championship_id = ${championshipId}
        order by s.points desc, s.goals_for desc
      `
    : user.role === 'ORGANIZER'
      ? await db`
          select s.*, t.name as team_name from standings s
          join teams t on t.id = s.team_id
          join championships ch on ch.id = s.championship_id
          where s.deleted_at is null and ch.owner_id = ${user.userId} and ch.deleted_at is null
          order by s.points desc, s.goals_for desc
        `
      : user.role === 'TEAM' && user.teamId
        ? await db`
            select s.*, t.name as team_name from standings s
            join teams t on t.id = s.team_id
            where s.deleted_at is null
              and exists (
                select 1 from standings mine
                where mine.team_id = ${user.teamId}
                  and mine.championship_id = s.championship_id
                  and mine.deleted_at is null
              )
            order by s.points desc, s.goals_for desc
          `
        : await db`
            select s.*, t.name as team_name from standings s
            join teams t on t.id = s.team_id
            where s.deleted_at is null
            order by s.points desc, s.goals_for desc
          `;
  return c.json(
    rows.map((s) => ({
      id: s.id,
      teamId: s.team_id,
      championshipId: s.championship_id,
      teamName: s.team_name,
      played: s.played,
      wins: s.wins,
      draws: s.draws,
      losses: s.losses,
      goalsFor: s.goals_for,
      goalsAgainst: s.goals_against,
      points: s.points,
    })),
  );
});

api.get('/statistics/dashboard', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  if (user.role === 'ORGANIZER') {
    const [championships] = await db`select count(*)::int as c from championships where deleted_at is null and owner_id = ${user.userId}`;
    const [teams] = await db`
      select count(distinct t.id)::int as c from teams t
      left join standings s on s.team_id = t.id and s.deleted_at is null
      left join championships ch_s on ch_s.id = s.championship_id and ch_s.deleted_at is null
      left join championships ch_t on ch_t.id = t.championship_id and ch_t.deleted_at is null
      where t.deleted_at is null and (ch_s.owner_id = ${user.userId} or ch_t.owner_id = ${user.userId})
    `;
    const [matches] = await db`
      select count(*)::int as c from matches m
      join rounds r on r.id = m.round_id
      join championships ch on ch.id = r.championship_id
      where m.deleted_at is null and ch.owner_id = ${user.userId} and ch.deleted_at is null
    `;
    const [goals] = await db`
      select coalesce(sum(s.goals_for),0)::int as c from standings s
      join championships ch on ch.id = s.championship_id
      where s.deleted_at is null and ch.owner_id = ${user.userId} and ch.deleted_at is null
    `;
    return c.json({ championships: championships.c, teams: teams.c, matches: matches.c, goals: goals.c });
  }
  if (user.role === 'TEAM' && user.teamId) {
    const [championships] = await db`
      select count(distinct ch.id)::int as c from championships ch
      left join standings s on s.championship_id = ch.id and s.team_id = ${user.teamId} and s.deleted_at is null
      left join teams t on t.id = ${user.teamId} and t.championship_id = ch.id and t.deleted_at is null
      where ch.deleted_at is null and (s.team_id is not null or t.id is not null)
    `;
    const [matches] = await db`
      select count(*)::int as c from matches m
      join rounds r on r.id = m.round_id
      where m.deleted_at is null
        and (
          exists (
            select 1 from standings s
            where s.team_id = ${user.teamId} and s.championship_id = r.championship_id and s.deleted_at is null
          )
          or exists (
            select 1 from teams t
            where t.id = ${user.teamId} and t.championship_id = r.championship_id and t.deleted_at is null
          )
        )
    `;
    const [goals] = await db`
      select count(*)::int as c from goals g
      join players p on p.id = g.player_id
      where g.deleted_at is null and p.team_id = ${user.teamId}
    `;
    return c.json({ championships: championships.c, teams: 1, matches: matches.c, goals: goals.c });
  }
  const [championships] = await db`select count(*)::int as c from championships where deleted_at is null`;
  const [teams] = await db`select count(*)::int as c from teams where deleted_at is null`;
  const [matches] = await db`select count(*)::int as c from matches where deleted_at is null`;
  const [goals] = await db`select count(*)::int as c from goals where deleted_at is null`;
  return c.json({
    championships: championships.c,
    teams: teams.c,
    matches: matches.c,
    goals: goals.c,
  });
});

api.get('/statistics/top-scorers', async (c) => {
  const db = c.get('sql');
  const championshipId = c.req.query('championshipId');
  if (championshipId) {
    const fromEvents = await db`
      select p.id as player_id, p.name as player_name, t.name as team_name, t.shield_url as team_shield,
        count(e.id)::int as goals
      from match_events e
      join players p on p.id = e.player_id
      join teams t on t.id = e.team_id
      join matches m on m.id = e.match_id
      join rounds r on r.id = m.round_id
      where e.deleted_at is null and e.event_type = 'GOAL' and r.championship_id = ${championshipId}
      group by p.id, p.name, t.name, t.shield_url
      order by goals desc
      limit 50
    `;
    if (fromEvents.length) return c.json(fromEvents);
  }
  const rows = championshipId
    ? await db`
        select p.id as player_id, p.name as player_name, t.name as team_name, t.shield_url as team_shield,
          count(g.id)::int as goals
        from goals g
        join players p on p.id = g.player_id
        join teams t on t.id = p.team_id
        join matches m on m.id = g.match_id
        join rounds r on r.id = m.round_id
        where g.deleted_at is null and r.championship_id = ${championshipId}
        group by p.id, p.name, t.name, t.shield_url
        order by goals desc
        limit 50
      `
    : await db`
        select p.id as player_id, p.name as player_name, t.name as team_name, t.shield_url as team_shield,
          count(g.id)::int as goals
        from goals g
        join players p on p.id = g.player_id
        join teams t on t.id = p.team_id
        where g.deleted_at is null
        group by p.id, p.name, t.name, t.shield_url
        order by goals desc
        limit 50
      `;
  return c.json(rows);
});

api.get('/statistics/player-stats', async (c) => {
  const db = c.get('sql');
  const championshipId = c.req.query('championshipId');
  if (!championshipId) return c.json({ goals: [], assists: [], yellowCards: [], redCards: [] });

  const goals = await db`
    select p.id as "playerId", p.name as "playerName", p.number as "playerNumber",
      t.id as "teamId", t.name as "teamName", t.short_name as "teamShortName", t.shield_url as "teamShield",
      count(e.id)::int as total
    from match_events e
    join players p on p.id = e.player_id
    join teams t on t.id = e.team_id
    join matches m on m.id = e.match_id
    join rounds r on r.id = m.round_id
    where e.deleted_at is null and e.event_type = 'GOAL' and r.championship_id = ${championshipId}
    group by p.id, p.name, p.number, t.id, t.name, t.short_name, t.shield_url
    order by total desc, p.name asc
    limit 100
  `;
  // Assistências: eventos ASSIST + assistência marcada no gol (related_player_id)
  const assists = await db`
    select p.id as "playerId", p.name as "playerName", p.number as "playerNumber",
      t.id as "teamId", t.name as "teamName", t.short_name as "teamShortName", t.shield_url as "teamShield",
      count(*)::int as total
    from (
      select e.player_id, e.team_id
      from match_events e
      join matches m on m.id = e.match_id
      join rounds r on r.id = m.round_id
      where e.deleted_at is null and e.event_type = 'ASSIST' and r.championship_id = ${championshipId}
      union all
      select e.related_player_id as player_id, e.team_id
      from match_events e
      join matches m on m.id = e.match_id
      join rounds r on r.id = m.round_id
      where e.deleted_at is null and e.event_type = 'GOAL'
        and e.related_player_id is not null and r.championship_id = ${championshipId}
    ) a
    join players p on p.id = a.player_id
    join teams t on t.id = a.team_id
    group by p.id, p.name, p.number, t.id, t.name, t.short_name, t.shield_url
    order by total desc, p.name asc
    limit 100
  `;
  const yellowCards = await db`
    select p.id as "playerId", p.name as "playerName", p.number as "playerNumber",
      t.id as "teamId", t.name as "teamName", t.short_name as "teamShortName", t.shield_url as "teamShield",
      count(e.id)::int as total
    from match_events e
    join players p on p.id = e.player_id
    join teams t on t.id = e.team_id
    join matches m on m.id = e.match_id
    join rounds r on r.id = m.round_id
    where e.deleted_at is null and e.event_type = 'YELLOW' and r.championship_id = ${championshipId}
    group by p.id, p.name, p.number, t.id, t.name, t.short_name, t.shield_url
    order by total desc, p.name asc
    limit 100
  `;
  const redCards = await db`
    select p.id as "playerId", p.name as "playerName", p.number as "playerNumber",
      t.id as "teamId", t.name as "teamName", t.short_name as "teamShortName", t.shield_url as "teamShield",
      count(e.id)::int as total
    from match_events e
    join players p on p.id = e.player_id
    join teams t on t.id = e.team_id
    join matches m on m.id = e.match_id
    join rounds r on r.id = m.round_id
    where e.deleted_at is null and e.event_type = 'RED' and r.championship_id = ${championshipId}
    group by p.id, p.name, p.number, t.id, t.name, t.short_name, t.shield_url
    order by total desc, p.name asc
    limit 100
  `;
  return c.json({ goals, assists, yellowCards, redCards });
});

api.post('/championships/:id/draw-groups', async (c) => {
  const denied = requireOrg(c);
  if (denied) return denied;
  const db = c.get('sql');
  const user = c.get('user');
  const id = c.req.param('id');
  const ownerErr = await assertChampionshipOwner(db, user, id);
  if (ownerErr) return c.json(ownerErr, 403);
  const body = await c.req.json<{ groupCount?: number }>().catch(() => ({} as { groupCount?: number }));

  const champs = await db`select * from championships where id = ${id} and deleted_at is null limit 1`;
  if (!champs.length) return c.json({ message: 'Campeonato não encontrado.' }, 404);

  let groups = await db`
    select * from groups where championship_id = ${id} and deleted_at is null order by name asc
  `;
  const wanted = Math.max(2, Math.min(16, Number(body.groupCount || champs[0].group_count || groups.length || 4)));
  const now = new Date().toISOString();

  if (groups.length < wanted) {
    for (let i = groups.length; i < wanted; i++) {
      await db`
        insert into groups (id, name, championship_id, created_at, updated_at)
        values (${uuid()}, ${`Grupo ${String.fromCharCode(65 + i)}`}, ${id}, ${now}, ${now})
      `;
    }
    groups = await db`select * from groups where championship_id = ${id} and deleted_at is null order by name asc`;
  }
  groups = groups.slice(0, wanted);

  const teams = await listTeamsInChampionship(db, id);
  if (teams.length < 2) {
    return c.json({ message: 'Cadastre ao menos 2 times para sortear os grupos.' }, 400);
  }

  // Fisher–Yates
  const shuffled = [...teams];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  await db`update teams set group_id = null, updated_at = ${now} where championship_id = ${id}`;
  // Também limpa group_id de times vinculados só via standings
  for (const t of teams) {
    await db`update teams set group_id = null, updated_at = ${now} where id = ${t.id}`;
  }

  const result: Array<{ groupId: string; groupName: string; teams: Array<{ id: string; name: string; shieldUrl?: string | null }> }> =
    groups.map((g) => ({
      groupId: String(g.id),
      groupName: String(g.name),
      teams: [],
    }));

  for (let i = 0; i < shuffled.length; i++) {
    const t = shuffled[i];
    const g = groups[i % groups.length];
    await db`update teams set group_id = ${g.id}, championship_id = coalesce(championship_id, ${id}), updated_at = ${now} where id = ${t.id}`;
    result[i % groups.length].teams.push({
      id: String(t.id),
      name: String(t.name),
      shieldUrl: (t.shield_url as string | null) ?? null,
    });
  }

  return c.json({
    message: 'Sorteio realizado.',
    groupCount: groups.length,
    groups: result,
  });
});

api.get('/statistics', async (c) => {
  const db = c.get('sql');
  const [totalPlayers] = await db`select count(*)::int as c from players where deleted_at is null`;
  const [totalCoaches] = await db`select count(*)::int as c from coaches where deleted_at is null`;
  const [finishedMatches] = await db`select count(*)::int as c from matches where deleted_at is null and status = 'FINISHED'::"MatchStatus"`;
  return c.json({ totalPlayers: totalPlayers.c, totalCoaches: totalCoaches.c, finishedMatches: finishedMatches.c });
});

api.get('/rounds', async (c) => {
  const db = c.get('sql');
  const championshipId = c.req.query('championshipId');
  if (!championshipId) return c.json([]);
  const rows = await db`
    select r.*, (select count(*) from matches m where m.round_id = r.id and m.deleted_at is null)::int as match_count
    from rounds r
    where r.championship_id = ${championshipId} and r.deleted_at is null
    order by r.number asc
  `;
  return c.json(rows.map((r) => ({ id: r.id, number: r.number, name: r.name, stage: r.stage, _count: { matches: r.match_count } })));
});

api.get('/reports/round', async (c) => {
  const db = c.get('sql');
  const championshipId = c.req.query('championshipId') || '';
  const roundNumber = Number(c.req.query('roundNumber') || 1);
  const format = c.req.query('format') || 'json';
  const rounds = await db`
    select r.*, ch.name as championship_name, ch.season
    from rounds r join championships ch on ch.id = r.championship_id
    where r.championship_id = ${championshipId} and r.number = ${roundNumber} and r.deleted_at is null
    limit 1
  `;
  if (!rounds.length) return c.json({ message: 'Rodada não encontrada' }, 404);
  const round = rounds[0];
  const matches = await db`
    select m.*, ht.name as home_name, at.name as away_name, ms.notes
    from matches m
    join teams ht on ht.id = m.home_team_id
    join teams at on at.id = m.away_team_id
    left join match_sheets ms on ms.match_id = m.id
    where m.round_id = ${round.id} and m.deleted_at is null
    order by m.scheduled_at asc
  `;
  const payload = {
    championship: round.championship_name,
    season: round.season,
    round: round.number,
    roundName: round.name || `Rodada ${round.number}`,
    matches: matches.map((m) => ({
      id: m.id,
      home: m.home_name,
      away: m.away_name,
      homeScore: m.home_score,
      awayScore: m.away_score,
      status: m.status,
      scheduledAt: m.scheduled_at,
      venue: m.venue,
      referee: m.referee,
      notes: m.notes || '',
    })),
  };
  if (format === 'json') return c.json(payload);
  const fileBase = `rodada-${round.number}`;
  if (format === 'csv' || format === 'excel') {
    const header = 'Mandante;Visitante;Placar;Status;Data;Local;Árbitro';
    const lines = payload.matches.map(
      (m) =>
        `${m.home};${m.away};${m.homeScore ?? '-'}x${m.awayScore ?? '-'};${m.status};${new Date(String(m.scheduledAt)).toLocaleString('pt-BR')};${m.venue ?? ''};${m.referee ?? ''}`,
    );
    return new Response([header, ...lines].join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileBase}.csv"`,
      },
    });
  }
  if (format === 'txt') {
    const body = [
      `Liga Certa — ${payload.championship} (${payload.season})`,
      String(payload.roundName),
      ''.padEnd(40, '-'),
      ...payload.matches.map(
        (m) =>
          `${m.home} ${m.homeScore ?? '-'} x ${m.awayScore ?? '-'} ${m.away} | ${new Date(String(m.scheduledAt)).toLocaleString('pt-BR')} | ${m.status}`,
      ),
    ].join('\n');
    return new Response(body, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Content-Disposition': `attachment; filename="${fileBase}.txt"`,
      },
    });
  }
  const html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"/><title>${payload.roundName}</title>
<style>body{font-family:Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #e2e8f0;padding:10px;text-align:left}th{background:#0f766e;color:#fff}@media print{button{display:none}}</style></head>
<body><button onclick="window.print()">Imprimir</button><h1>${payload.championship}</h1><h2>${payload.roundName} — ${payload.season}</h2>
<table><thead><tr><th>Mandante</th><th>Placar</th><th>Visitante</th><th>Data</th><th>Status</th></tr></thead><tbody>
${payload.matches.map((m) => `<tr><td>${m.home}</td><td>${m.homeScore ?? '-'} x ${m.awayScore ?? '-'}</td><td>${m.away}</td><td>${new Date(String(m.scheduledAt)).toLocaleString('pt-BR')}</td><td>${m.status}</td></tr>`).join('')}
</tbody></table></body></html>`;
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Disposition': format === 'pdf' ? `inline; filename="${fileBase}.html"` : `attachment; filename="${fileBase}.html"`,
    },
  });
});

// ---- Plano / cota ----
api.get('/me/plan', async (c) => {
  const db = c.get('sql');
  const user = c.get('user');
  if (user.role === 'TEAM') {
    return c.json({
      role: 'TEAM',
      message: 'Contas de time são livres. A cota vale para a organização dona do campeonato.',
      unlimited: true,
    });
  }
  const plan = await getOwnerPlan(db, user.userId);
  if (!plan) return c.json({ message: 'Usuário não encontrado' }, 404);
  return c.json(plan);
});

api.get('/admin/organizations', async (c) => {
  const user = c.get('user');
  if (user.role !== 'ADMIN') return c.json({ message: 'Apenas admin.' }, 403);
  const db = c.get('sql');
  const rows = await db`
    select u.id, u.name, u.email, u.max_teams, u.plan_expires_at, u.created_at,
      (
        select count(*)::int from teams t
        join championships ch on ch.id = t.championship_id
        where ch.owner_id = u.id and t.deleted_at is null and ch.deleted_at is null
      ) as used_teams
    from users u
    where u.deleted_at is null and u.role = 'ORGANIZER'::"UserRole"
    order by u.created_at desc
  `;
  return c.json(
    rows.map((r) => {
      const maxTeams = Number(r.max_teams ?? FREE_TEAM_QUOTA);
      const expires = r.plan_expires_at ? new Date(String(r.plan_expires_at)) : null;
      const expired = Boolean(expires && expires.getTime() < Date.now());
      const effectiveMaxTeams = expired ? FREE_TEAM_QUOTA : maxTeams;
      return {
        id: r.id,
        name: r.name,
        email: r.email,
        maxTeams,
        effectiveMaxTeams,
        usedTeams: Number(r.used_teams || 0),
        planExpiresAt: expires ? expires.toISOString() : null,
        planActive: !expired && maxTeams > FREE_TEAM_QUOTA,
        createdAt: r.created_at,
      };
    }),
  );
});

api.patch('/admin/organizations/:id', async (c) => {
  const user = c.get('user');
  if (user.role !== 'ADMIN') return c.json({ message: 'Apenas admin.' }, 403);
  const db = c.get('sql');
  const id = c.req.param('id');
  const body = await c.req.json<{
    maxTeams?: number;
    planDays?: number;
    planExpiresAt?: string | null;
    email?: string;
  }>();

  let targetId = id;
  if (body.email) {
    const found = await db`
      select id from users
      where lower(email) = ${body.email.trim().toLowerCase()} and role = 'ORGANIZER'::"UserRole" and deleted_at is null
      limit 1
    `;
    if (!found.length) return c.json({ message: 'Organização com este e-mail não encontrada.' }, 404);
    targetId = String(found[0].id);
  }

  const existing = await db`
    select id from users where id = ${targetId} and role = 'ORGANIZER'::"UserRole" and deleted_at is null limit 1
  `;
  if (!existing.length) return c.json({ message: 'Organização não encontrada.' }, 404);

  const maxTeams = Math.max(FREE_TEAM_QUOTA, Number(body.maxTeams ?? FREE_TEAM_QUOTA));
  let expiresIso: string | null = null;
  if (body.planExpiresAt === null) {
    expiresIso = null;
  } else if (body.planExpiresAt) {
    expiresIso = new Date(body.planExpiresAt).toISOString();
  } else if (body.planDays != null) {
    expiresIso = new Date(Date.now() + Number(body.planDays) * 24 * 60 * 60 * 1000).toISOString();
  } else if (maxTeams > FREE_TEAM_QUOTA) {
    expiresIso = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
  }

  const now = new Date().toISOString();
  await db`
    update users set
      max_teams = ${maxTeams},
      plan_expires_at = ${expiresIso},
      updated_at = ${now}
    where id = ${targetId}
  `;
  const plan = await getOwnerPlan(db, targetId);
  return c.json({ message: 'Plano liberado.', plan });
});

api.post('/admin/organizations/unlock', async (c) => {
  const user = c.get('user');
  if (user.role !== 'ADMIN') return c.json({ message: 'Apenas admin.' }, 403);
  const db = c.get('sql');
  const body = await c.req.json<{ email: string; maxTeams: number; planDays?: number }>();
  const email = (body.email || '').trim().toLowerCase();
  if (!email) return c.json({ message: 'Informe o e-mail da organização.' }, 400);
  const maxTeams = Math.max(FREE_TEAM_QUOTA, Number(body.maxTeams || FREE_TEAM_QUOTA));
  const planDays = Number(body.planDays ?? 60);
  const found = await db`
    select id, name, email from users
    where lower(email) = ${email} and role = 'ORGANIZER'::"UserRole" and deleted_at is null
    limit 1
  `;
  if (!found.length) return c.json({ message: 'Nenhuma organização com este e-mail. Peça para criar a conta primeiro.' }, 404);
  const expiresIso = new Date(Date.now() + planDays * 24 * 60 * 60 * 1000).toISOString();
  const now = new Date().toISOString();
  const temporaryPassword = generateTempPassword(10);
  const passwordHash = await hashPassword(temporaryPassword);
  await db`
    update users set
      max_teams = ${maxTeams},
      plan_expires_at = ${expiresIso},
      password_hash = ${passwordHash},
      must_change_password = true,
      updated_at = ${now}
    where id = ${found[0].id}
  `;
  const plan = await getOwnerPlan(db, String(found[0].id));
  return c.json({
    message: `Liberado ${maxTeams} times por ${planDays} dias. Senha temporária gerada — deve ser trocada no primeiro login.`,
    plan,
    temporaryPassword,
    email: found[0].email,
    name: found[0].name,
    mustChangePassword: true,
  });
});

api.get('/admin/users', async (c) => {
  const user = c.get('user');
  if (user.role !== 'ADMIN') return c.json({ message: 'Apenas admin.' }, 403);
  const db = c.get('sql');
  const roleFilter = c.req.query('role'); // ORGANIZER | TEAM | all
  const rows =
    roleFilter === 'ORGANIZER' || roleFilter === 'TEAM'
      ? await db`
          select id, name, email, role, must_change_password, max_teams, plan_expires_at, created_at, team_id
          from users
          where deleted_at is null and role = ${roleFilter}::"UserRole"
          order by created_at desc
        `
      : await db`
          select id, name, email, role, must_change_password, max_teams, plan_expires_at, created_at, team_id
          from users
          where deleted_at is null and role in ('ORGANIZER'::"UserRole", 'TEAM'::"UserRole")
          order by role asc, created_at desc
        `;
  return c.json(
    rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      role: r.role,
      teamId: r.team_id,
      mustChangePassword: Boolean(r.must_change_password),
      maxTeams: r.max_teams,
      planExpiresAt: r.plan_expires_at,
      createdAt: r.created_at,
    })),
  );
});

api.post('/admin/users/reset-password', async (c) => {
  const user = c.get('user');
  if (user.role !== 'ADMIN') return c.json({ message: 'Apenas admin.' }, 403);
  const db = c.get('sql');
  const body = await c.req.json<{ email?: string; userId?: string }>();
  const email = (body.email || '').trim().toLowerCase();
  const rows = body.userId
    ? await db`
        select id, name, email, role from users
        where id = ${body.userId} and deleted_at is null
          and role in ('ORGANIZER'::"UserRole", 'TEAM'::"UserRole")
        limit 1
      `
    : email
      ? await db`
          select id, name, email, role from users
          where lower(email) = ${email} and deleted_at is null
            and role in ('ORGANIZER'::"UserRole", 'TEAM'::"UserRole")
          limit 1
        `
      : [];
  if (!rows.length) return c.json({ message: 'Usuário (organização ou time) não encontrado.' }, 404);
  const temporaryPassword = generateTempPassword(10);
  const passwordHash = await hashPassword(temporaryPassword);
  const now = new Date().toISOString();
  await db`
    update users set
      password_hash = ${passwordHash},
      must_change_password = true,
      updated_at = ${now}
    where id = ${rows[0].id}
  `;
  return c.json({
    message: 'Senha temporária gerada. O usuário deve trocar no próximo login.',
    temporaryPassword,
    email: rows[0].email,
    name: rows[0].name,
    role: rows[0].role,
    mustChangePassword: true,
  });
});

api.post('/auth/change-password', async (c) => {
  const user = c.get('user');
  const db = c.get('sql');
  const body = await c.req.json<{ currentPassword?: string; newPassword: string }>();
  const newPassword = (body.newPassword || '').trim();
  if (newPassword.length < 6) return c.json({ message: 'Nova senha: mínimo 6 caracteres.' }, 400);
  const rows = await db`
    select id, password_hash, must_change_password
    from users where id = ${user.userId} and deleted_at is null limit 1
  `;
  if (!rows.length) return c.json({ message: 'Usuário não encontrado.' }, 404);
  const mustChange = Boolean(rows[0].must_change_password);
  if (!mustChange) {
    if (!body.currentPassword) return c.json({ message: 'Informe a senha atual.' }, 400);
    const ok = await verifyPassword(String(body.currentPassword), String(rows[0].password_hash));
    if (!ok) return c.json({ message: 'Senha atual incorreta.' }, 401);
  } else if (body.currentPassword) {
    const ok = await verifyPassword(String(body.currentPassword), String(rows[0].password_hash));
    if (!ok) return c.json({ message: 'Senha temporária incorreta.' }, 401);
  }
  const passwordHash = await hashPassword(newPassword);
  const now = new Date().toISOString();
  await db`
    update users set password_hash = ${passwordHash}, must_change_password = false, updated_at = ${now}
    where id = ${user.userId}
  `;
  return c.json({ message: 'Senha atualizada.', mustChangePassword: false });
});

// Logo / mídia upload on same worker (R2)
api.post('/upload', async (c) => {
  const form = await c.req.formData();
  const file = form.get('file');
  const folderRaw = String(form.get('folder') || 'logos');
  if (!file || typeof file === 'string') return c.json({ error: 'Missing file' }, 400);
  const blob = file as File;
  if (!blob.type.startsWith('image/')) return c.json({ error: 'image only' }, 415);
  if (blob.size > 3 * 1024 * 1024) return c.json({ error: 'too large (max 3MB)' }, 413);
  const allowed = ['logos', 'championships', 'teams', 'athletes', 'matches'];
  const folder = allowed.includes(folderRaw) ? folderRaw : 'logos';
  const ext = blob.type.includes('webp')
    ? 'webp'
    : blob.type.includes('png')
      ? 'png'
      : blob.type.includes('svg')
        ? 'svg'
        : 'jpg';
  const key = `${folder}/${crypto.randomUUID()}.${ext}`;
  await c.env.LOGOS.put(key, await blob.arrayBuffer(), {
    httpMetadata: { contentType: blob.type },
    customMetadata: { private: folder === 'athletes' ? '1' : '0' },
  });
  const base = c.env.PUBLIC_BASE_URL.replace(/\/$/, '');
  return c.json({ key, url: `${base}/${key}`, access: folder === 'athletes' ? 'restricted' : 'public' }, 201);
});

app.route('/api', api);


export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api') || request.method === 'OPTIONS') {
      return app.fetch(request, env, ctx);
    }
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Liga Certa API. Use /api/*', { status: 200 });
  },
};

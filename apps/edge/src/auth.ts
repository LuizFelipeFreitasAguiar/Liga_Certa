import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import type { Context, Next } from 'hono';
import type { Env } from './env';
import type { Sql } from './db';

export type AuthUser = {
  userId: string;
  email: string;
  role: string;
  teamId: string | null;
};

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function signToken(secret: string, user: AuthUser) {
  return new SignJWT({
    email: user.email,
    role: user.role,
    teamId: user.teamId,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(new TextEncoder().encode(secret));
}

export async function authMiddleware(
  c: Context<{ Bindings: Env; Variables: { user: AuthUser; sql: Sql } }>,
  next: Next,
) {
  const header = c.req.header('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return c.json({ message: 'Unauthorized' }, 401);
  try {
    const { payload } = await jwtVerify(match[1], new TextEncoder().encode(c.env.JWT_SECRET));
    const userId = String(payload.sub);
    let email = String(payload.email || '');
    let role = String(payload.role || 'VIEWER');
    let teamId = (payload.teamId as string | null) ?? null;

    // Sempre sincroniza team_id/role do banco (evita token desatualizado após criar time / entrar no torneio)
    try {
      const db = c.get('sql');
      if (db) {
        const rows = await db`
          select email, role, team_id from users
          where id = ${userId} and deleted_at is null
          limit 1
        `;
        if (rows.length) {
          email = String(rows[0].email || email);
          role = String(rows[0].role || role);
          teamId = (rows[0].team_id as string | null) ?? null;
        }
      }
    } catch {
      /* mantém payload do JWT */
    }

    c.set('user', { userId, email, role, teamId });
    await next();
  } catch {
    return c.json({ message: 'Unauthorized' }, 401);
  }
}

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

export async function authMiddleware(c: Context<{ Bindings: Env; Variables: { user: AuthUser; sql: Sql } }>, next: Next) {
  const header = c.req.header('Authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return c.json({ message: 'Unauthorized' }, 401);
  try {
    const { payload } = await jwtVerify(match[1], new TextEncoder().encode(c.env.JWT_SECRET));
    c.set('user', {
      userId: String(payload.sub),
      email: String(payload.email || ''),
      role: String(payload.role || 'VIEWER'),
      teamId: (payload.teamId as string | null) ?? null,
    });
    await next();
  } catch {
    return c.json({ message: 'Unauthorized' }, 401);
  }
}

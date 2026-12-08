import type { User, UserRole } from '@/types';

const TOKEN_KEY = 'liga_certa_token';
const USER_KEY = 'liga_certa_user';

export function getAuthToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function isAuthenticated(): boolean {
  return Boolean(getAuthToken());
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function setAuthUser(user: Pick<User, 'id' | 'name' | 'email' | 'role'> & { teamId?: string }): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getAuthUser(): (Pick<User, 'id' | 'name' | 'email' | 'role'> & { teamId?: string }) | null {
  try {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function getAuthRole(): UserRole | null {
  return getAuthUser()?.role ?? null;
}

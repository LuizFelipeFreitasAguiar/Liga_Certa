import type { User, UserRole } from '@/types';

const TOKEN_KEY = 'liga_certa_token';
const USER_KEY = 'liga_certa_user';

export type AuthUser = Pick<User, 'id' | 'name' | 'email' | 'role'> & {
  teamId?: string;
  mustChangePassword?: boolean;
};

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

export function setAuthUser(user: AuthUser): void {
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function getAuthUser(): AuthUser | null {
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

export function mustChangePassword(): boolean {
  return Boolean(getAuthUser()?.mustChangePassword);
}

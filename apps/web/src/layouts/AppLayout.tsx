import { Outlet, Link, useLocation, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Trophy,
  Users,
  Shield,
  LogOut,
  Menu,
  X,
  Plus,
  ClipboardList,
  KeyRound,
  BookOpen,
  BadgeDollarSign,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { cn } from '@/utils/cn';
import { clearAuthToken, getAuthRole, getAuthToken, getAuthUser, mustChangePassword } from '@/utils/auth';
import { AppPageBackground, MarketingHeader } from '@/components/layout/MarketingLayout';
import { ROLE_LABELS, isOrgRole } from '@/utils/labels';
import type { UserRole } from '@/types';

function isNavActive(pathname: string, to: string) {
  if (to === '/dashboard') return pathname === '/dashboard';
  if (to === '/championships') {
    if (pathname === '/championships') return true;
    if (!pathname.startsWith('/championships/')) return false;
    return !pathname.startsWith('/championships/join') && !pathname.startsWith('/championships/new');
  }
  if (to === '/teams') {
    return pathname === '/teams' || pathname.startsWith('/teams/');
  }
  if (to === '/meu-time' || to === '/teams/new') {
    return pathname === '/meu-time' || pathname === '/teams/new' || /^\/teams\/[^/]+/.test(pathname);
  }
  return pathname === to || pathname.startsWith(`${to}/`);
}

type NavItem = {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  roles?: UserRole[];
  hideFor?: UserRole[];
};

const navItems: NavItem[] = [
  { to: '/dashboard', label: 'Início', icon: LayoutDashboard },
  { to: '/planos', label: 'Planos', icon: BadgeDollarSign },
  { to: '/admin/planos', label: 'Liberar planos', icon: BadgeDollarSign, roles: ['ADMIN'] },
  { to: '/championships', label: 'Competições', icon: Trophy, roles: ['ADMIN', 'ORGANIZER', 'STAFF'] },
  { to: '/teams', label: 'Equipes', icon: Users, roles: ['ADMIN', 'ORGANIZER'] },
  { to: '/championships', label: 'Meus torneios', icon: Trophy, roles: ['TEAM'] },
  { to: '/championships/join', label: 'Entrar no torneio', icon: KeyRound, roles: ['TEAM'] },
  { to: '/meu-time', label: 'Meu time', icon: Shield, roles: ['TEAM'] },
  { to: '/coaches', label: 'Comissão', icon: ClipboardList, roles: ['TEAM'] },
  { to: '/tutorial', label: 'Ajuda', icon: BookOpen },
];

export function AppLayout() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const role = getAuthRole();
  const user = getAuthUser();

  const visibleNav = useMemo(
    () =>
      navItems.filter((item) => {
        if (item.hideFor && role && item.hideFor.includes(role)) return false;
        if (item.roles && role && !item.roles.includes(role)) return false;
        return true;
      }),
    [role],
  );

  const handleLogout = () => {
    clearAuthToken();
    window.location.href = '/login';
  };

  return (
    <AppPageBackground>
      <MarketingHeader variant="solid" />
      <div className="mx-auto flex max-w-7xl gap-6 px-6 py-8 lg:px-12">
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 w-72 transform border-r border-white/10 bg-liga-navy-deep/95 p-6 backdrop-blur transition-transform lg:static lg:translate-x-0 lg:rounded-2xl lg:border lg:bg-liga-panel/60',
            mobileOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="mb-6">
            <p className="font-display text-xs uppercase tracking-wide text-white/40">Conta</p>
            <p className="mt-1 truncate font-display text-sm font-semibold text-white">{user?.name}</p>
            <p className="truncate font-display text-xs text-liga-blue">{role ? ROLE_LABELS[role] : ''}</p>
          </div>
          <div className="mb-8 flex items-center justify-between lg:hidden">
            <span className="font-display text-lg font-bold text-white">Menu</span>
            <button type="button" onClick={() => setMobileOpen(false)} className="text-white">
              <X className="h-5 w-5" />
            </button>
          </div>
          <nav className="flex flex-col gap-1">
            {visibleNav.map(({ to, label, icon: Icon }) => {
              const href = to === '/meu-time' && role === 'TEAM' && !user?.teamId ? '/teams/new' : to;
              const text = to === '/meu-time' && role === 'TEAM' && !user?.teamId ? 'Criar meu time' : label;
              return (
                <Link
                  key={`${to}-${label}`}
                  to={href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex items-center gap-3 rounded-xl px-4 py-3 font-display text-sm font-medium transition',
                    isNavActive(location.pathname, to)
                      ? 'bg-liga-blue/20 text-liga-blue ring-1 ring-liga-blue/40'
                      : 'text-white/70 hover:bg-white/10 hover:text-white',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {text}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-8 flex w-full items-center gap-3 rounded-xl px-4 py-3 font-display text-sm text-white/70 transition hover:bg-white/10 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Sair
          </button>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setMobileOpen(false)} />
        )}

        <div className="min-w-0 flex-1">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg bg-liga-panel p-2 text-white">
              <Menu className="h-5 w-5" />
            </button>
          </div>
          <Outlet />
        </div>
      </div>
    </AppPageBackground>
  );
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = getAuthToken();
  const location = useLocation();
  if (!token) return <Navigate to="/login" replace />;
  if (mustChangePassword() && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }
  return <>{children}</>;
}

export function RoleRoute({
  children,
  allow,
}: {
  children: React.ReactNode;
  allow: UserRole[];
}) {
  const role = getAuthRole();
  if (!role || !allow.includes(role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <>{children}</>;
}

export function OrgOnly({ children }: { children: React.ReactNode }) {
  const role = getAuthRole();
  if (!isOrgRole(role)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

export function AppPageHeader({
  title,
  description,
  actionTo,
  actionLabel,
}: {
  title: string;
  description?: string;
  actionTo?: string;
  actionLabel?: string;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-semibold text-white sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 font-display text-base text-white/70 sm:text-xl">{description}</p>}
      </div>
      {actionTo && actionLabel && (
        <Link to={actionTo} className="inline-flex items-center gap-2 rounded-xl bg-liga-blue px-5 py-3 font-display text-sm font-semibold text-white hover:bg-liga-blue/90">
          <Plus className="h-4 w-4" />
          {actionLabel}
        </Link>
      )}
    </div>
  );
}

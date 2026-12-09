import { Outlet, Link, useLocation, Navigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { getAuthRole, getAuthToken, mustChangePassword } from '@/utils/auth';
import { AppPageBackground, MarketingHeader } from '@/components/layout/MarketingLayout';
import { isOrgRole } from '@/utils/labels';
import type { UserRole } from '@/types';

export function AppLayout() {
  return (
    <AppPageBackground>
      <MarketingHeader variant="solid" />
      <main className="mx-auto w-full max-w-6xl px-6 py-8 lg:px-8">
        <Outlet />
      </main>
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
        <h1 className="font-display text-2xl font-semibold text-white sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 font-display text-sm text-white/70 sm:text-base">{description}</p>}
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

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { getAuthRole, isAuthenticated } from '@/utils/auth';
import { isOrgRole } from '@/utils/labels';
import { LigaLogo } from '@/components/layout/LigaLogo';

const publicLinks = [
  { href: '/#inicio', label: 'Início' },
  { href: '/#planos', label: 'Planos' },
  { href: '/#contato', label: 'Fale conosco' },
  { href: '/visitante', label: 'Visitante' },
];

interface MarketingHeaderProps {
  variant?: 'transparent' | 'solid';
}

export function MarketingHeader({ variant = 'transparent' }: MarketingHeaderProps) {
  const location = useLocation();
  const loggedIn = isAuthenticated();
  const role = getAuthRole();
  const org = isOrgRole(role);
  const isAuthPage = location.pathname.startsWith('/login') || location.pathname.startsWith('/register');
  const [open, setOpen] = useState(false);

  const accountLinks = [
    { href: '/dashboard', label: 'Início' },
    { href: '/championships', label: org || role === 'STAFF' ? 'Competições' : 'Meus torneios' },
    org ? { href: '/teams', label: 'Equipes' } : { href: '/meu-time', label: 'Meu time' },
    { href: '/planos', label: 'Planos' },
    ...(role === 'ADMIN' ? [{ href: '/admin/planos', label: 'Liberar planos' }] : []),
  ];

  const links = loggedIn ? accountLinks : publicLinks;

  return (
    <header
      className={cn(
        'relative z-30 w-full px-6 py-5 lg:px-12',
        variant === 'solid' && 'border-b border-white/10 bg-liga-navy',
      )}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
        <LigaLogo imageClassName="h-11 sm:h-12" to={loggedIn ? '/dashboard' : '/'} />

        <nav className="hidden items-center gap-7 lg:flex">
          {links.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              className={cn(
                'liga-nav-link text-base',
                location.pathname === link.href && 'text-white',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {loggedIn ? (
            <Link
              to="/dashboard"
              className="hidden rounded-xl bg-liga-blue px-5 py-2.5 font-body text-base font-medium text-white transition hover:bg-liga-blue/90 sm:inline-flex"
            >
              Minha conta
            </Link>
          ) : (
            <Link
              to={isAuthPage ? '/register' : '/login'}
              className="rounded-xl bg-liga-blue px-5 py-2.5 font-body text-base font-medium text-white transition hover:bg-liga-blue/90"
            >
              {isAuthPage ? 'Criar conta' : 'Acessar conta'}
            </Link>
          )}
          <button
            type="button"
            className="rounded-lg p-2 text-white lg:hidden"
            aria-label={open ? 'Fechar menu' : 'Abrir menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {open && (
        <nav className="mx-auto mt-4 flex max-w-7xl flex-col gap-1 rounded-2xl border border-white/10 bg-liga-navy-deep/95 p-3 lg:hidden">
          {links.map((link) => (
            <Link
              key={link.label}
              to={link.href}
              onClick={() => setOpen(false)}
              className="rounded-xl px-4 py-3 font-display text-base text-white/90 hover:bg-white/10"
            >
              {link.label}
            </Link>
          ))}
          {loggedIn && (
            <Link
              to="/dashboard"
              onClick={() => setOpen(false)}
              className="mt-1 rounded-xl bg-liga-blue px-4 py-3 text-center font-display text-base font-semibold text-white"
            >
              Minha conta
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

export function HeroBackground({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden liga-hero-bg">
      <div className="liga-glow-orb -right-32 top-0 h-[500px] w-[500px]" />
      <div className="liga-glow-orb -left-20 top-40 h-[300px] w-[300px] bg-liga-blue/30" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

export function AppPageBackground({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-liga-navy">
      <div className="liga-glow-orb -right-40 -top-20 h-[400px] w-[400px]" />
      <div className="liga-glow-orb -left-32 top-1/3 h-[250px] w-[250px]" />
      <div className="relative z-10">{children}</div>
    </div>
  );
}

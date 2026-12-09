import { Link, NavLink, Outlet, useLocation, useParams } from 'react-router-dom';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown } from 'lucide-react';
import { LoadingState } from '@/design-system/components';
import { FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { getAuthRole } from '@/utils/auth';
import { isOrgRole, statusLabel } from '@/utils/labels';
import { cn } from '@/utils/cn';
import api from '@/api/client';
import type { Championship } from '@/types';

type NavLeaf = { to: string; label: string; end?: boolean; crumb: string; match?: (path: string) => boolean };
type NavModule = { id: string; label: string; items: NavLeaf[] };

export default function ChampionshipShell() {
  const { id } = useParams();
  const location = useLocation();
  const canManage = isOrgRole(getAuthRole());
  const role = getAuthRole();
  const canStaff = role === 'STAFF' || canManage;
  const [openModules, setOpenModules] = useState<Record<string, boolean>>({});

  const { data: championship, isLoading, isError } = useQuery({
    queryKey: ['championship', id],
    queryFn: () =>
      api.get<Championship & { inviteSlug?: string }>(`/championships/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  const modules = useMemo<NavModule[]>(() => {
    const base: NavModule[] = [
      {
        id: 'overview',
        label: 'Dashboard',
        items: [{ to: `/championships/${id}`, end: true, label: 'Visão geral', crumb: 'Visão geral' }],
      },
      {
        id: 'competition',
        label: 'Competição',
        items: canManage
          ? [
              { to: `/championships/${id}/config-juventude`, label: 'Configurações', crumb: 'Configurações' },
              { to: `/championships/${id}/inscricoes`, label: 'Inscrições', crumb: 'Inscrições' },
            ]
          : [],
      },
      {
        id: 'games',
        label: 'Jogos',
        items: [
          {
            to: `/championships/${id}/partidas`,
            label: 'Partidas',
            crumb: 'Partidas',
            match: (path) =>
              path === `/championships/${id}/partidas` || path.startsWith(`/championships/${id}/partidas/`),
          },
          { to: `/championships/${id}/classificacao`, label: 'Classificação', crumb: 'Classificação' },
          { to: `/championships/${id}/artilharia`, label: 'Artilharia', crumb: 'Artilharia' },
          ...(canManage
            ? [
                { to: `/championships/${id}/chaveamento`, label: 'Grupos e chave', crumb: 'Chaveamento' },
                { to: `/championships/${id}/estatisticas`, label: 'Estatísticas', crumb: 'Estatísticas' },
              ]
            : []),
        ],
      },
      {
        id: 'ops',
        label: 'Operação',
        items: canStaff
          ? [{ to: `/championships/${id}/presenca`, label: 'Presença / QR', crumb: 'Presença' }]
          : [],
      },
      {
        id: 'reports',
        label: 'Relatórios',
        items: canManage
          ? [{ to: `/championships/${id}/relatorios`, label: 'Central de relatórios', crumb: 'Relatórios' }]
          : [],
      },
    ];
    return base.filter((m) => m.items.length > 0);
  }, [id, canManage, canStaff]);

  const flatItems = modules.flatMap((m) => m.items.map((item) => ({ ...item, module: m.label })));

  const active = useMemo(() => {
    const path = location.pathname;
    const matches = flatItems
      .filter((item) =>
        item.match
          ? item.match(path)
          : item.end
            ? path === item.to
            : path === item.to || path.startsWith(`${item.to}/`),
      )
      .sort((a, b) => b.to.length - a.to.length);
    return matches[0];
  }, [flatItems, location.pathname]);

  if (isLoading) return <LoadingState message="Carregando torneio..." className="text-white" />;
  if (isError || !championship) {
    return <FigmaErrorBanner message="Torneio não encontrado ou sem permissão." />;
  }

  const toggle = (moduleId: string) =>
    setOpenModules((prev) => ({ ...prev, [moduleId]: !(prev[moduleId] ?? true) }));

  const isCreatingMatch = location.pathname.endsWith('/partidas/nova');

  return (
    <div>
      <Breadcrumbs
        items={[
          { label: 'Campeonatos', to: '/championships' },
          { label: championship.name, to: `/championships/${id}` },
          ...(isCreatingMatch
            ? [{ label: 'Jogos', to: `/championships/${id}/partidas` }, { label: 'Criar partida' }]
            : active && active.to !== `/championships/${id}`
              ? [{ label: active.module }, { label: active.crumb }]
              : [{ label: 'Visão geral' }]),
        ]}
      />

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-white sm:text-4xl">{championship.name}</h1>
          <p className="mt-1 font-display text-base text-white/70">
            Temporada {championship.season} · {statusLabel(championship.status)} · {statusLabel(championship.format)}
          </p>
        </div>
        {canManage && !isCreatingMatch && (
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/championships/${id}/partidas/nova`}
              className="inline-flex rounded-xl bg-liga-blue px-4 py-2.5 font-display text-sm font-semibold text-white hover:bg-liga-blue/90"
            >
              Nova partida
            </Link>
            <Link
              to={`/championships/${id}/presenca`}
              className="inline-flex rounded-xl border border-white/20 px-4 py-2.5 font-display text-sm text-white hover:bg-white/10"
            >
              Presença QR
            </Link>
          </div>
        )}
      </div>

      <div className="mb-8 gap-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="mb-6 hidden space-y-3 rounded-2xl border border-white/10 bg-liga-panel/40 p-3 lg:mb-0 lg:block">
          {modules.map((mod) => {
            const isOpen = openModules[mod.id] ?? true;
            return (
              <div key={mod.id}>
                <button
                  type="button"
                  onClick={() => toggle(mod.id)}
                  className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 font-display text-[11px] font-semibold uppercase tracking-wide text-white/45 hover:text-white/70"
                >
                  {mod.label}
                  <ChevronDown className={cn('h-3.5 w-3.5 transition', !isOpen && '-rotate-90')} />
                </button>
                {isOpen && (
                  <div className="mt-1 space-y-0.5">
                    {mod.items.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) => {
                          const forced =
                            item.match?.(location.pathname) ||
                            (item.end ? location.pathname === item.to : false);
                          const on = forced || isActive;
                          return cn(
                            'block rounded-xl px-3 py-2 font-display text-sm transition',
                            on
                              ? 'bg-liga-blue/20 text-liga-blue ring-1 ring-liga-blue/40'
                              : 'text-white/65 hover:bg-white/10 hover:text-white',
                          );
                        }}
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </aside>

        <div className="min-w-0">
          <nav className="mb-6 flex gap-1 overflow-x-auto border-b border-white/10 pb-px lg:hidden">
            {flatItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => {
                  const forced = item.match?.(location.pathname);
                  const on = forced || isActive;
                  return cn(
                    'shrink-0 rounded-t-xl px-3 py-2.5 font-display text-sm font-medium transition',
                    on
                      ? 'bg-liga-blue/20 text-liga-blue ring-1 ring-liga-blue/40'
                      : 'text-white/60 hover:bg-white/10 hover:text-white',
                  );
                }}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          <Outlet context={{ championship, championshipId: id!, canManage }} />
        </div>
      </div>
    </div>
  );
}

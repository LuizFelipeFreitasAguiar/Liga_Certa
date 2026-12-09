import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { LoadingState } from '@/design-system/components';
import { FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { getAuthRole } from '@/utils/auth';
import { isOrgRole, statusLabel } from '@/utils/labels';
import { cn } from '@/utils/cn';
import api from '@/api/client';
import type { Championship } from '@/types';

export default function ChampionshipShell() {
  const { id } = useParams();
  const canManage = isOrgRole(getAuthRole());

  const { data: championship, isLoading, isError } = useQuery({
    queryKey: ['championship', id],
    queryFn: () =>
      api.get<Championship & { inviteSlug?: string }>(`/championships/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando torneio..." className="text-white" />;
  if (isError || !championship) {
    return <FigmaErrorBanner message="Torneio não encontrado ou sem permissão." />;
  }

  const role = getAuthRole();
  const canStaff = role === 'STAFF' || canManage;

  const tabs = [
    { to: `/championships/${id}`, end: true, label: 'Visão geral' },
    { to: `/championships/${id}/partidas`, label: 'Partidas' },
    { to: `/championships/${id}/classificacao`, label: 'Classificação' },
    { to: `/championships/${id}/artilharia`, label: 'Atletas' },
    ...(canManage
      ? [
          { to: `/championships/${id}/inscricoes`, label: 'Inscrições' },
          { to: `/championships/${id}/config-juventude`, label: 'Config. inscrição' },
          { to: `/championships/${id}/estatisticas`, label: 'Estatísticas' },
          { to: `/championships/${id}/chaveamento`, label: 'Chaveamento' },
          { to: `/championships/${id}/relatorios`, label: 'Relatórios' },
        ]
      : []),
    ...(canStaff ? [{ to: `/championships/${id}/presenca`, label: 'Presença' }] : []),
  ];

  return (
    <div>
      <div className="mb-6">
        <Link to="/championships" className="font-display text-sm text-liga-blue hover:underline">
          ← Voltar aos torneios
        </Link>
        <h1 className="mt-2 font-display text-3xl font-semibold text-white sm:text-4xl">{championship.name}</h1>
        <p className="mt-1 font-display text-base text-white/70">
          Temporada {championship.season} · {statusLabel(championship.status)} · {statusLabel(championship.format)}
        </p>
      </div>

      <nav className="mb-8 flex gap-1 overflow-x-auto border-b border-white/10 pb-px">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) =>
              cn(
                'shrink-0 rounded-t-xl px-4 py-2.5 font-display text-sm font-medium transition',
                isActive
                  ? 'bg-liga-blue/20 text-liga-blue ring-1 ring-liga-blue/40'
                  : 'text-white/60 hover:bg-white/10 hover:text-white',
              )
            }
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>

      <Outlet context={{ championship, championshipId: id!, canManage }} />
    </div>
  );
}

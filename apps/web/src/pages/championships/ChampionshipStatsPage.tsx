import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FigmaPanel, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Match, Standing, Team } from '@/types';

export default function ChampionshipStatsPage() {
  const { id } = useParams();

  const { data: teams, isLoading: tLoad, isError } = useQuery({
    queryKey: ['teams', id],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });
  const { data: matches, isLoading: mLoad } = useQuery({
    queryKey: ['matches', id],
    queryFn: () => api.get<Match[]>('/matches', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });
  const { data: standings, isLoading: sLoad } = useQuery({
    queryKey: ['standings', id],
    queryFn: () => api.get<Standing[]>('/standings', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  if (tLoad || mLoad || sLoad) return <LoadingState message="Carregando estatísticas..." />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar estatísticas." />;

  const finished = (matches ?? []).filter((m) => m.status === 'FINISHED').length;
  const scheduled = (matches ?? []).filter((m) => m.status === 'SCHEDULED').length;
  const goals = (standings ?? []).reduce((acc, s) => acc + (s.goalsFor || 0), 0);
  const leader = standings?.[0];

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl font-semibold text-white">Estatísticas do torneio</h2>
      <p className="mb-6 font-display text-sm text-white/60">Resumo rápido só deste campeonato.</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Times</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{teams?.length ?? 0}</p>
        </FigmaPanel>
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Partidas finalizadas</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{finished}</p>
        </FigmaPanel>
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Partidas agendadas</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{scheduled}</p>
        </FigmaPanel>
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Gols no torneio</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{goals}</p>
        </FigmaPanel>
      </div>
      {leader && (
        <FigmaPanel className="mt-6">
          <p className="font-display text-sm text-white/60">Líder da tabela</p>
          <p className="mt-1 font-display text-2xl font-semibold text-white">
            {leader.teamName} · {leader.points} pts
          </p>
        </FigmaPanel>
      )}
    </div>
  );
}

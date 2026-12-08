import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FigmaPanel, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState, EmptyState } from '@/design-system/components';
import api from '@/api/client';

export default function BracketPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['bracket', id],
    queryFn: () => api.get(`/championships/${id}/bracket`).then((r) => r.data),
    enabled: Boolean(id),
  });

  if (isLoading) return <LoadingState message="Carregando chaveamento..." />;
  if (isError || !data) return <FigmaErrorBanner message="Erro ao carregar chaveamento." />;

  const rounds = data.rounds ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Chaveamento</h2>
        <p className="mt-1 font-display text-sm text-white/60">Fases eliminatórias e grupos deste torneio.</p>
      </div>

      {(data.groups?.length ?? 0) > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.groups.map((g: { id: string; name: string; teams: { id: string; name: string }[] }) => (
            <FigmaPanel key={g.id}>
              <h3 className="mb-3 font-display text-lg font-semibold text-white">{g.name}</h3>
              <ul className="space-y-2 text-sm text-white/80">
                {g.teams.map((t) => (
                  <li key={t.id}>{t.name}</li>
                ))}
              </ul>
            </FigmaPanel>
          ))}
        </div>
      )}

      {!rounds.length ? (
        <EmptyState title="Sem chaveamento" description="Crie rodadas de mata-mata para montar a chave." />
      ) : (
        <div className="space-y-6 overflow-x-auto">
          {rounds.map((round: {
            id: string;
            name?: string;
            stage?: string;
            matches: {
              id: string;
              homeScore: number | null;
              awayScore: number | null;
              homeTeam: { name: string };
              awayTeam: { name: string };
              status: string;
            }[];
          }) => (
            <FigmaPanel key={round.id}>
              <h3 className="mb-4 font-display text-lg font-semibold text-white">
                {round.name || round.stage}
              </h3>
              <div className="grid gap-3 sm:grid-cols-2">
                {round.matches.map((m) => (
                  <div key={m.id} className="rounded-xl bg-liga-navy-deep/60 px-4 py-3 font-display text-sm text-white">
                    <p className="font-semibold">
                      {m.homeTeam?.name} <span className="text-white/40">×</span> {m.awayTeam?.name}
                    </p>
                    <p className="mt-1 text-liga-blue">
                      {m.homeScore ?? '-'} × {m.awayScore ?? '-'}
                    </p>
                  </div>
                ))}
              </div>
            </FigmaPanel>
          ))}
        </div>
      )}
    </div>
  );
}

import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel } from '@/components/layout/FigmaAppUI';
import { LoadingState, EmptyState } from '@/design-system/components';
import api from '@/api/client';

export default function BracketPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['bracket', id],
    queryFn: () => api.get(`/championships/${id}/bracket`).then((r) => r.data),
    enabled: Boolean(id),
  });

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <div className="text-destructive">Erro ao carregar chaveamento.</div>;

  const rounds = data.rounds ?? [];

  return (
    <div className="space-y-6">
      <AppPageHeader
        title="Chaveamento"
        description={data.championship?.name}
        actionTo={`/championships/${id}`}
        actionLabel="Voltar"
      />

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

      {rounds.length === 0 ? (
        <EmptyState title="Sem chaveamento ainda" description="Cadastre partidas em fases de mata-mata." />
      ) : (
        <div className="-mx-2 overflow-x-auto px-2 pb-4">
          <div className="flex min-w-max gap-4">
            {rounds.map((round: {
              id: string;
              name: string | null;
              number: number;
              stage: string;
              matches: Array<{
                id: string;
                homeScore?: number | null;
                awayScore?: number | null;
                homeTeam?: { name: string };
                awayTeam?: { name: string };
              }>;
            }) => (
              <div key={round.id} className="w-64 shrink-0 space-y-3">
                <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-white/70">
                  {round.name || round.stage}
                </h3>
                {round.matches.map((m) => (
                  <Link
                    key={m.id}
                    to={`/matches/${m.id}/sheet`}
                    className="block rounded-2xl border border-white/10 bg-liga-panel/70 p-4 transition hover:border-liga-blue/60"
                  >
                    <p className="text-sm text-white">{m.homeTeam?.name ?? 'A definir'}</p>
                    <p className="my-1 font-display text-lg font-semibold text-white">
                      {m.homeScore ?? '-'} x {m.awayScore ?? '-'}
                    </p>
                    <p className="text-sm text-white">{m.awayTeam?.name ?? 'A definir'}</p>
                  </Link>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

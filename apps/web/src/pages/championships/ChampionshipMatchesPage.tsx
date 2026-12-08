import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ClipboardList } from 'lucide-react';
import { FigmaBadge, FigmaEmptyPanel, FigmaErrorBanner, FigmaPanel, FigmaRowActions } from '@/components/layout/FigmaAppUI';
import { TeamBadge } from '@/components/TeamBadge';
import { LoadingState } from '@/design-system/components';
import { useDeleteItem } from '@/hooks/useDeleteItem';
import { statusLabel } from '@/utils/labels';
import api from '@/api/client';
import type { Match } from '@/types';

type Ctx = { championshipId: string; canManage: boolean };

function statusVariant(status: Match['status']) {
  if (status === 'LIVE') return 'live' as const;
  if (status === 'FINISHED') return 'finished' as const;
  return 'default' as const;
}

export default function ChampionshipMatchesPage() {
  const { id } = useParams();
  const { canManage } = useOutletContext<Ctx>();
  const deleteMutation = useDeleteItem(['matches', id || ''], '/matches');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['matches', id],
    queryFn: () => api.get<Match[]>('/matches', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando partidas..." />;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-2xl font-semibold text-white">Partidas do torneio</h2>
          <p className="font-display text-sm text-white/60">Confrontos e placares só deste campeonato.</p>
        </div>
        {canManage && (
          <Link to={`/championships/${id}/partidas/nova`} className="liga-btn-primary inline-flex text-sm">
            Criar partida
          </Link>
        )}
      </div>

      {isError && <FigmaErrorBanner message="Erro ao carregar partidas." />}

      {!data?.length ? (
        <FigmaEmptyPanel
          title="Nenhuma partida neste torneio"
          description={canManage ? 'Crie a primeira partida com os times deste campeonato.' : 'Aguarde a organização criar os confrontos.'}
          actionTo={canManage ? `/championships/${id}/partidas/nova` : undefined}
          actionLabel={canManage ? 'Criar partida' : undefined}
        />
      ) : (
        <div className="space-y-4">
          {data.map((m, i) => (
            <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
              <FigmaPanel className="flex flex-col gap-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <TeamBadge
                        name={m.homeTeam?.name ?? 'Mandante'}
                        shortName={(m.homeTeam as { shortName?: string } | undefined)?.shortName}
                        shieldUrl={(m.homeTeam as { shieldUrl?: string } | undefined)?.shieldUrl}
                      />
                      <span className="font-display text-white/40">×</span>
                      <TeamBadge
                        name={m.awayTeam?.name ?? 'Visitante'}
                        shortName={(m.awayTeam as { shortName?: string } | undefined)?.shortName}
                        shieldUrl={(m.awayTeam as { shieldUrl?: string } | undefined)?.shieldUrl}
                      />
                    </div>
                    <Link
                      to={`/matches/${m.id}/sheet`}
                      className="mt-2 inline-block font-display text-3xl font-bold text-white transition hover:text-liga-blue"
                      title="Controle de placar e estatísticas"
                    >
                      {m.homeScore ?? '-'} <span className="text-white/40">×</span> {m.awayScore ?? '-'}
                    </Link>
                    <p className="mt-2 font-display text-sm text-white/60">
                      {new Date(m.scheduledAt).toLocaleString('pt-BR')}
                      {m.roundNumber != null ? ` · Rodada ${m.roundNumber}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-row items-center justify-between gap-3 sm:flex-col sm:items-end">
                    <FigmaBadge variant={statusVariant(m.status)}>{statusLabel(m.status)}</FigmaBadge>
                    {canManage && (
                      <FigmaRowActions
                        editTo={`/matches/${m.id}/edit?championshipId=${id}`}
                        onDelete={() => {
                          if (confirm('Excluir esta partida?')) deleteMutation.mutate(m.id);
                        }}
                        deleting={deleteMutation.isPending}
                      />
                    )}
                  </div>
                </div>
                <Link
                  to={`/matches/${m.id}/sheet`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 font-display text-sm font-semibold text-white transition hover:bg-white/10 sm:w-auto"
                >
                  <ClipboardList className="h-4 w-4" />
                  Súmula
                </Link>
              </FigmaPanel>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

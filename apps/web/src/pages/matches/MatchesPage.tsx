import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { ClipboardList } from 'lucide-react';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaBadge, FigmaEmptyPanel, FigmaErrorBanner, FigmaPanel, FigmaRowActions } from '@/components/layout/FigmaAppUI';
import { TeamBadge } from '@/components/TeamBadge';
import { LoadingState } from '@/design-system/components';
import { useDeleteItem } from '@/hooks/useDeleteItem';
import api from '@/api/client';
import type { Match } from '@/types';
import { getAuthRole } from '@/utils/auth';
import { isOrgRole } from '@/utils/labels';

function statusVariant(status: Match['status']) {
  if (status === 'LIVE') return 'live' as const;
  if (status === 'FINISHED') return 'finished' as const;
  return 'default' as const;
}

function statusLabel(status: Match['status']) {
  const map = { SCHEDULED: 'Agendada', LIVE: 'Ao vivo', FINISHED: 'Finalizada', CANCELLED: 'Cancelada' };
  return map[status] ?? status;
}

export default function MatchesPage() {
  const deleteMutation = useDeleteItem(['matches'], '/matches');
  const canManage = isOrgRole(getAuthRole());
  const { data, isLoading, isError } = useQuery({
    queryKey: ['matches'],
    queryFn: () => api.get<Match[]>('/matches').then((r) => r.data),
  });

  if (isLoading) return <LoadingState message="Carregando partidas..." />;

  return (
    <div>
      <AppPageHeader
        title="Partidas"
        description="Agenda e resultados dos jogos."
        actionTo={canManage ? '/matches/new' : undefined}
        actionLabel={canManage ? 'Nova partida' : undefined}
      />
      {isError && <FigmaErrorBanner message="Erro ao carregar partidas." />}
      {!data?.length ? (
        <FigmaEmptyPanel
          title="Nenhuma partida agendada"
          description={canManage ? 'Cadastre partidas no campeonato.' : 'Aguarde a organização criar os confrontos.'}
          actionTo={canManage ? '/matches/new' : undefined}
          actionLabel={canManage ? 'Cadastrar partida' : undefined}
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
                        shortName={m.homeTeam?.shortName}
                        shieldUrl={m.homeTeam?.shieldUrl}
                      />
                      <span className="font-display text-white/40">×</span>
                      <TeamBadge
                        name={m.awayTeam?.name ?? 'Visitante'}
                        shortName={m.awayTeam?.shortName}
                        shieldUrl={m.awayTeam?.shieldUrl}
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
                        editTo={`/matches/${m.id}/edit`}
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

import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaErrorBanner, FigmaEmptyPanel, FigmaListCard, FigmaPanel, FigmaRowActions } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import { useDeleteItem } from '@/hooks/useDeleteItem';
import { getAuthRole } from '@/utils/auth';
import { isOrgRole, statusLabel } from '@/utils/labels';
import api from '@/api/client';
import type { Championship } from '@/types';

export default function ChampionshipsPage() {
  const canManage = isOrgRole(getAuthRole());
  const deleteMutation = useDeleteItem(['championships'], '/championships');
  const { data, isLoading, isError } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get<Championship[]>('/championships').then((r) => r.data),
  });

  if (isLoading) return <LoadingState message="Carregando campeonatos..." className="text-white" />;

  return (
    <div>
      <AppPageHeader
        title={canManage ? 'Meus Campeonatos' : 'Meus Torneios'}
        description={
          canManage
            ? 'Crie e gerencie seus campeonatos esportivos.'
            : 'Torneios em que o seu time está participando.'
        }
        actionTo={canManage ? '/championships/new' : '/championships/join'}
        actionLabel={canManage ? 'Novo campeonato' : 'Entrar com código'}
      />
      {isError && (
        <FigmaErrorBanner message="Erro ao carregar campeonatos. Tente novamente em instantes." />
      )}
      {!data?.length ? (
        <FigmaEmptyPanel
          title={canManage ? 'Nenhum campeonato' : 'Você ainda não entrou em nenhum torneio'}
          description={
            canManage
              ? 'Crie seu primeiro campeonato para começar.'
              : 'Peça o código à organização e entre pelo botão abaixo.'
          }
          actionLabel={canManage ? 'Criar campeonato' : 'Entrar no torneio'}
          actionTo={canManage ? '/championships/new' : '/championships/join'}
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <div className="space-y-3">
                <FigmaListCard
                  title={c.name}
                  subtitle={`Temporada ${c.season} · ${statusLabel(c.status)}`}
                  meta={
                    c.startDate && c.endDate
                      ? `${new Date(c.startDate).toLocaleDateString('pt-BR')} - ${new Date(c.endDate).toLocaleDateString('pt-BR')}`
                      : statusLabel(c.format) || 'Datas a definir'
                  }
                  actionLabel={canManage ? 'Gerenciar →' : 'Ver torneio →'}
                  actionTo={`/championships/${c.id}`}
                />
                {canManage ? (
                  <FigmaRowActions
                    editTo={`/championships/${c.id}/edit`}
                    onDelete={() => {
                      if (confirm(`Excluir campeonato "${c.name}"?`)) deleteMutation.mutate(c.id);
                    }}
                    deleting={deleteMutation.isPending}
                  />
                ) : (
                  <FigmaPanel className="!p-3">
                    <div className="flex flex-wrap gap-2">
                      <Link to={`/championships/${c.id}/partidas`} className="rounded-lg bg-white/10 px-3 py-1.5 font-display text-xs text-white hover:bg-white/20">
                        Partidas
                      </Link>
                      <Link to={`/championships/${c.id}/classificacao`} className="rounded-lg bg-white/10 px-3 py-1.5 font-display text-xs text-white hover:bg-white/20">
                        Classificação
                      </Link>
                      <Link to={`/meu-time`} className="rounded-lg bg-liga-blue/80 px-3 py-1.5 font-display text-xs text-white hover:bg-liga-blue">
                        Meu time
                      </Link>
                    </div>
                  </FigmaPanel>
                )}
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

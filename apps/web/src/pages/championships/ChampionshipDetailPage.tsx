import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaErrorBanner, FigmaPanel, FigmaListCard } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import { getAuthRole, getAuthUser } from '@/utils/auth';
import { isOrgRole, statusLabel } from '@/utils/labels';
import api from '@/api/client';
import type { Championship, Team } from '@/types';

export default function ChampionshipDetailPage() {
  const { id } = useParams();
  const role = getAuthRole();
  const user = getAuthUser();
  const canManage = isOrgRole(role);
  const [copied, setCopied] = useState(false);

  const { data: championship, isLoading, isError } = useQuery({
    queryKey: ['championship', id],
    queryFn: () => api.get<Championship & { inviteSlug?: string }>(`/championships/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  const { data: teams } = useQuery({
    queryKey: ['teams', id],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id && canManage,
  });

  if (isLoading) return <LoadingState message="Carregando campeonato..." className="text-white" />;

  if (isError || !championship) {
    return <FigmaErrorBanner message="Campeonato não encontrado ou sem permissão." />;
  }

  // Time só vê torneios em que participa (lista já filtrada); se abrir ID alheio, API/lista protege
  if (role === 'TEAM' && !canManage) {
    // ok — leitura
  }

  const inviteCode = championship.inviteSlug || '';
  const publicUrl = inviteCode ? `${window.location.origin}/p/${inviteCode}` : '';

  const copyCode = async () => {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <AppPageHeader
        title={championship.name}
        description={`Temporada ${championship.season} · ${statusLabel(championship.status)} · ${statusLabel(championship.format)}`}
        actionTo={canManage ? `/championships/${id}/edit` : undefined}
        actionLabel={canManage ? 'Editar campeonato' : undefined}
      />

      {!canManage && (
        <FigmaPanel className="mb-6">
          <p className="font-display text-white/80">
            Seu time participa deste torneio. Aqui você acompanha o andamento; o cadastro de atletas fica em{' '}
            <Link to="/meu-time" className="text-liga-blue hover:underline">Meu time</Link>.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/standings" className="liga-btn-primary inline-flex text-sm">Classificação</Link>
            <Link to="/matches" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Partidas
            </Link>
            <Link to="/top-scorers" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Artilharia
            </Link>
            {user?.teamId && (
              <Link to={`/teams/${user.teamId}`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
                Abrir meu time
              </Link>
            )}
          </div>
        </FigmaPanel>
      )}

      {canManage && inviteCode && (
        <FigmaPanel className="mb-6">
          <h2 className="font-display text-lg font-semibold text-white">Código para os times entrarem</h2>
          <p className="mt-1 font-display text-sm text-white/60">
            Envie este código aos times. Eles entram pela conta Tipo Time → Entrar no torneio.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <code className="rounded-xl bg-black/40 px-4 py-3 font-mono text-lg text-liga-blue">{inviteCode}</code>
            <button type="button" onClick={copyCode} className="liga-btn-primary text-sm">
              {copied ? 'Copiado!' : 'Copiar código'}
            </button>
            {publicUrl && (
              <a href={publicUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
                Página do visitante
              </a>
            )}
          </div>
        </FigmaPanel>
      )}

      {canManage && (
        <>
          <FigmaPanel className="mb-8">
            <p className="font-display text-white/70">
              {championship.startDate && championship.endDate
                ? `${new Date(championship.startDate).toLocaleDateString('pt-BR')} — ${new Date(championship.endDate).toLocaleDateString('pt-BR')}`
                : 'Datas a definir'}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link to={`/teams/new?championshipId=${id}`} className="liga-btn-primary inline-flex text-sm">
                Novo time
              </Link>
              <Link to="/matches/new" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
                Nova partida
              </Link>
              <Link to={`/championships/${id}/bracket`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
                Chaveamento / sorteio
              </Link>
              <Link to="/reports" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
                Relatórios
              </Link>
            </div>
          </FigmaPanel>

          <h2 className="mb-4 font-display text-xl font-semibold text-white">Times do campeonato</h2>
          {!teams?.length ? (
            <FigmaPanel>
              <p className="font-display text-white/60">Nenhum time cadastrado neste campeonato.</p>
            </FigmaPanel>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {teams.map((t) => (
                <FigmaListCard
                  key={t.id}
                  title={t.name}
                  subtitle={t.shortName}
                  actionLabel="Gerenciar →"
                  actionTo={`/teams/${t.id}`}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

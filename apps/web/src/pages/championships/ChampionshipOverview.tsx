import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { FigmaPanel, FigmaListCard } from '@/components/layout/FigmaAppUI';
import { getAuthUser } from '@/utils/auth';
import api from '@/api/client';
import type { Championship, Team } from '@/types';

type Ctx = { championship: Championship & { inviteSlug?: string }; championshipId: string; canManage: boolean };

export default function ChampionshipOverview() {
  const { id } = useParams();
  const { championship, canManage } = useOutletContext<Ctx>();
  const user = getAuthUser();
  const [copied, setCopied] = useState(false);

  const { data: teams } = useQuery({
    queryKey: ['teams', id],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  const { data: matches } = useQuery({
    queryKey: ['matches', id],
    queryFn: () => api.get('/matches', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  const inviteCode = championship.inviteSlug || '';
  const publicUrl = inviteCode ? `${window.location.origin}/p/${inviteCode}` : '';

  const copyCode = async () => {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Times</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{teams?.length ?? 0}</p>
        </FigmaPanel>
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Partidas</p>
          <p className="mt-1 font-display text-3xl font-bold text-white">{matches?.length ?? 0}</p>
        </FigmaPanel>
        <FigmaPanel>
          <p className="font-display text-sm text-white/60">Acesso rápido</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link to={`/championships/${id}/partidas`} className="liga-btn-primary inline-flex text-xs">
              Ver partidas
            </Link>
            {canManage && (
              <Link to={`/championships/${id}/partidas/nova`} className="rounded-xl border border-white/20 px-3 py-2 font-display text-xs text-white hover:bg-white/10">
                Criar partida
              </Link>
            )}
          </div>
        </FigmaPanel>
      </div>

      {canManage && inviteCode && (
        <FigmaPanel>
          <h2 className="font-display text-lg font-semibold text-white">Código para os times entrarem</h2>
          <p className="mt-1 font-display text-sm text-white/60">
            Os times usam este código em Entrar no torneio.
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

      {!canManage && (
        <FigmaPanel>
          <p className="font-display text-white/80">
            Seu time participa deste torneio. Cadastre atletas em{' '}
            <Link to="/meu-time" className="text-liga-blue hover:underline">Meu time</Link>.
          </p>
          {user?.teamId && (
            <Link to={`/teams/${user.teamId}`} className="liga-btn-primary mt-4 inline-flex text-sm">
              Abrir meu time
            </Link>
          )}
        </FigmaPanel>
      )}

      {canManage && (
        <div className="flex flex-wrap gap-3">
          <Link to={`/championships/${id}/edit`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
            Editar torneio
          </Link>
          <Link to={`/teams/new?championshipId=${id}`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
            Novo time
          </Link>
          <Link to={`/championships/${id}/partidas/nova`} className="liga-btn-primary inline-flex text-sm">
            Criar partida
          </Link>
        </div>
      )}

      <div>
        <h2 className="mb-4 font-display text-xl font-semibold text-white">Times do torneio</h2>
        {!teams?.length ? (
          <FigmaPanel>
            <p className="font-display text-white/60">Nenhum time neste torneio ainda.</p>
          </FigmaPanel>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((t) => (
              <FigmaListCard
                key={t.id}
                title={t.name}
                subtitle={t.shortName}
                actionLabel={canManage || user?.teamId === t.id ? 'Abrir →' : undefined}
                actionTo={canManage || user?.teamId === t.id ? `/teams/${t.id}` : undefined}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

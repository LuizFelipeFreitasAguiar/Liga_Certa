import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FigmaPanel, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { getAuthUser } from '@/utils/auth';
import api from '@/api/client';
import type { Championship, Team } from '@/types';

type Ctx = { championship: Championship & { inviteSlug?: string }; championshipId: string; canManage: boolean };

export default function ChampionshipOverview() {
  const { id } = useParams();
  const { championship, canManage } = useOutletContext<Ctx>();
  const user = getAuthUser();
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const { data: teams, isFetching } = useQuery({
    queryKey: ['teams', id],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  const { data: matches } = useQuery({
    queryKey: ['matches', id],
    queryFn: () => api.get('/matches', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  const removeTeam = useMutation({
    mutationFn: (teamId: string) => api.delete(`/teams/${teamId}`),
    onSuccess: async () => {
      setRemovingId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['teams', id] }),
        queryClient.invalidateQueries({ queryKey: ['standings', id] }),
        queryClient.invalidateQueries({ queryKey: ['matches', id] }),
        queryClient.refetchQueries({ queryKey: ['teams', id] }),
      ]);
    },
    onError: (err: { response?: { data?: { message?: string } } }) => {
      setErrorMsg(err.response?.data?.message || 'Não foi possível remover o time.');
      setRemovingId(null);
    },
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

      {errorMsg && <FigmaErrorBanner message={errorMsg} />}

      {canManage && inviteCode && (
        <FigmaPanel>
          <h2 className="font-display text-lg font-semibold text-white">Código para os times entrarem</h2>
          <p className="mt-1 font-display text-sm text-white/60">
            Os times usam este código em Entrar no torneio. Cada torneio é isolado.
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
          <Link to={`/teams/new?championshipId=${id}`} className="liga-btn-primary inline-flex text-sm">
            Incluir time
          </Link>
          <Link to={`/championships/${id}/partidas/nova`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
            Criar partida
          </Link>
        </div>
      )}

      <div>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-white">Times deste torneio</h2>
          {canManage && (
            <Link to={`/teams/new?championshipId=${id}`} className="font-display text-sm text-liga-blue hover:underline">
              + Incluir time
            </Link>
          )}
        </div>
        {!teams?.length ? (
          <FigmaPanel>
            <p className="font-display text-white/60">
              Nenhum time neste torneio ainda.
              {canManage && ' Inclua um time ou compartilhe o código de entrada.'}
            </p>
          </FigmaPanel>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {teams.map((t) => (
              <article key={t.id} className="liga-card-championship">
                <h3 className="font-display text-xl font-semibold text-white">{t.name}</h3>
                <p className="mt-2 font-display text-sm font-semibold text-liga-blue-dark">{t.shortName}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {(canManage || user?.teamId === t.id) && (
                    <Link
                      to={`/teams/${t.id}`}
                      className="rounded-lg bg-liga-blue/20 px-3 py-1.5 font-display text-sm text-liga-blue hover:bg-liga-blue/30"
                    >
                      Atletas / elenco
                    </Link>
                  )}
                  {canManage && (
                    <button
                      type="button"
                      disabled={removingId === t.id || isFetching}
                      className="rounded-lg border border-red-400/40 px-3 py-1.5 font-display text-sm text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      onClick={() => {
                        if (!confirm(`Remover "${t.name}" deste campeonato?`)) return;
                        setErrorMsg('');
                        setRemovingId(t.id);
                        removeTeam.mutate(t.id);
                      }}
                    >
                      {removingId === t.id ? 'Removendo…' : 'Remover'}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

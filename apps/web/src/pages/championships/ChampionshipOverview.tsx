import { Link, useOutletContext, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { FigmaErrorBanner, FigmaSuccessBanner, FigmaFormField, FigmaInput } from '@/components/layout/FigmaAppUI';
import { FormSection } from '@/components/FormSection';
import { TeamBadge } from '@/components/TeamBadge';
import { getApiErrorMessage } from '@/utils/apiError';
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
  const [successMsg, setSuccessMsg] = useState('');
  const [groupCount, setGroupCount] = useState(String(championship.groupCount || 4));
  const [drawResult, setDrawResult] = useState<Array<{ groupName: string; teams: Array<{ id: string; name: string; shieldUrl?: string | null }> }> | null>(null);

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

  const removeTeam = useMutation({
    mutationFn: (teamId: string) => api.delete(`/teams/${teamId}`),
    onSuccess: async () => {
      setRemovingId(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['teams', id] }),
        queryClient.invalidateQueries({ queryKey: ['standings', id] }),
        queryClient.invalidateQueries({ queryKey: ['matches', id] }),
      ]);
    },
    onError: (err) => {
      setErrorMsg(getApiErrorMessage(err, 'Não foi possível remover o time.'));
      setRemovingId(null);
    },
  });

  const drawGroups = useMutation({
    mutationFn: () =>
      api.post(`/championships/${id}/draw-groups`, { groupCount: Number(groupCount) || 4 }),
    onSuccess: async (res) => {
      setErrorMsg('');
      setSuccessMsg(res.data?.message || 'Sorteio realizado.');
      setDrawResult(res.data?.groups || []);
      await queryClient.invalidateQueries({ queryKey: ['teams', id] });
      await queryClient.invalidateQueries({ queryKey: ['bracket', id] });
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha no sorteio dos grupos.'));
    },
  });

  const inviteCode = championship.inviteSlug || '';
  const finished = (matches || []).filter((m: { status?: string }) => m.status === 'FINISHED').length;
  const scheduled = (matches || []).filter((m: { status?: string }) => m.status === 'SCHEDULED').length;

  const copyCode = async () => {
    if (!inviteCode) return;
    await navigator.clipboard.writeText(inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}

      <FormSection title="Indicadores" description="Visão rápida desta competição.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Equipes" value={teams?.length ?? 0} />
          <Stat label="Partidas" value={matches?.length ?? 0} />
          <Stat label="Realizadas" value={finished} />
          <Stat label="Agendadas" value={scheduled} />
        </div>
        {canManage && championship.athleteGoal ? (
          <p className="mt-3 font-display text-sm text-white/55">
            Meta de atletas: {championship.athleteGoal}
            {championship.maxTeams ? ` · limite de equipes: ${championship.maxTeams}` : ''}
          </p>
        ) : null}
      </FormSection>

      {canManage && (
        <FormSection title="Operação" description="Atalhos do dia a dia — o menu lateral tem o restante.">
          <div className="flex flex-wrap gap-2">
            <Link to={`/championships/${id}/partidas/nova`} className="liga-btn-primary text-sm">
              Criar partida
            </Link>
            <Link to={`/championships/${id}/presenca`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Presença QR
            </Link>
            <Link to={`/championships/${id}/inscricoes`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Inscrições
            </Link>
            <Link to={`/championships/${id}/relatorios`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Relatórios
            </Link>
            <a
              href={`${window.location.origin}/inscricao/${id}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10"
            >
              Página pública
            </a>
            <Link to={`/championships/${id}/edit`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Editar dados
            </Link>
          </div>
        </FormSection>
      )}

      {canManage && inviteCode && (
        <FormSection title="Código para times" description="Os times entram em Entrar no torneio com este código.">
          <div className="flex flex-wrap items-center gap-3">
            <code className="rounded-xl bg-black/40 px-4 py-3 font-mono text-lg text-liga-blue">{inviteCode}</code>
            <button type="button" onClick={copyCode} className="liga-btn-primary text-sm">
              {copied ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
        </FormSection>
      )}

      {canManage && (championship.format === 'GROUPS_CUP' || championship.groupCount) && (
        <FormSection title="Sorteio de grupos" description="Distribui equipes nos grupos para filtrar a criação de partidas.">
          <div className="flex flex-wrap items-end gap-3">
            <FigmaFormField label="Qtd. de grupos">
              <FigmaInput
                type="number"
                min={2}
                max={16}
                value={groupCount}
                onChange={(e) => setGroupCount(e.target.value)}
                className="w-28"
              />
            </FigmaFormField>
            <button
              type="button"
              disabled={drawGroups.isPending || !(teams?.length)}
              onClick={() => drawGroups.mutate()}
              className="liga-btn-primary text-sm disabled:opacity-50"
            >
              {drawGroups.isPending ? 'Sorteando…' : 'Sortear grupos'}
            </button>
          </div>
          {drawResult && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {drawResult.map((g) => (
                <div key={g.groupName} className="rounded-xl border border-white/10 bg-black/20 p-3">
                  <p className="font-display font-semibold text-white">{g.groupName}</p>
                  <ul className="mt-2 space-y-1">
                    {g.teams.map((t) => (
                      <li key={t.id} className="font-display text-sm text-white/70">
                        {t.name}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </FormSection>
      )}

      <FormSection
        title="Equipes"
        description={canManage ? 'Gerencie o elenco pelo card da equipe.' : 'Times participantes.'}
      >
        {canManage && (
          <Link
            to={`/teams/new?championshipId=${id}`}
            className="mb-3 inline-flex rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10"
          >
            Incluir equipe
          </Link>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {(teams || []).map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 px-3 py-3">
              <div className="min-w-0">
                <Link to={`/teams/${t.id}`}>
                  <TeamBadge name={t.name} shortName={t.shortName} shieldUrl={t.shieldUrl} />
                </Link>
                {(t.playerCount ?? 0) === 0 && (
                  <p className="mt-1 font-display text-xs text-amber-200">Time sem atletas cadastrados</p>
                )}
              </div>
              {canManage && (
                <button
                  type="button"
                  className="shrink-0 font-display text-xs text-red-300 hover:underline"
                  disabled={removingId === t.id}
                  onClick={() => {
                    if (!window.confirm(`Remover ${t.name} do torneio?`)) return;
                    setRemovingId(t.id);
                    removeTeam.mutate(t.id);
                  }}
                >
                  Remover
                </button>
              )}
            </div>
          ))}
          {!teams?.length && (
            <p className="font-display text-sm text-white/50">
              Nenhuma equipe ainda.
              {user?.role === 'TEAM' ? ' Entre com o código do torneio.' : ''}
            </p>
          )}
        </div>
      </FormSection>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-white/10 bg-black/20 p-4">
      <p className="font-display text-sm text-white/55">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold text-white">{value}</p>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { TeamBadge } from '@/components/TeamBadge';
import { LoadingState, Badge } from '@/design-system/components';
import { getApiErrorMessage } from '@/utils/apiError';
import { getAuthRole } from '@/utils/auth';
import { statusLabel } from '@/utils/labels';
import api from '@/api/client';

type Player = { id: string; number: number; name: string; position?: string };
type TeamSide = {
  id: string;
  name: string;
  shortName?: string;
  shieldUrl?: string | null;
  players?: Player[];
};
type EventType = 'GOAL' | 'ASSIST' | 'YELLOW' | 'RED';
type DraftEvent = {
  key: string;
  type: EventType;
  teamId: string;
  playerId: string;
  minute: number;
  relatedPlayerId?: string;
};

const EVENT_LABEL: Record<EventType, string> = {
  GOAL: 'Gol',
  ASSIST: 'Assistência',
  YELLOW: 'Cartão amarelo',
  RED: 'Cartão vermelho',
};

function newKey() {
  return crypto.randomUUID();
}

export default function MatchSheetPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const role = getAuthRole();
  const canEdit = role === 'ADMIN' || role === 'ORGANIZER';

  const [homeScore, setHomeScore] = useState<string>('');
  const [awayScore, setAwayScore] = useState<string>('');
  const [status, setStatus] = useState('SCHEDULED');
  const [notes, setNotes] = useState('');
  const [events, setEvents] = useState<DraftEvent[]>([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['match-sheet', id],
    queryFn: () => api.get(`/matches/${id}/sheet`).then((r) => r.data),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (!data) return;
    setHomeScore(data.homeScore != null ? String(data.homeScore) : '');
    setAwayScore(data.awayScore != null ? String(data.awayScore) : '');
    setStatus(data.status || 'SCHEDULED');
    setNotes(data.sheet?.notes || '');
    setEvents(
      (data.events || []).map((e: {
        id: string;
        type: EventType;
        teamId: string;
        playerId: string;
        minute: number;
        relatedPlayerId?: string;
      }) => ({
        key: e.id || newKey(),
        type: e.type,
        teamId: e.teamId,
        playerId: e.playerId,
        minute: e.minute ?? 0,
        relatedPlayerId: e.relatedPlayerId || undefined,
      })),
    );
  }, [data]);

  const homeTeam = data?.homeTeam as TeamSide | undefined;
  const awayTeam = data?.awayTeam as TeamSide | undefined;
  const championshipId = data?.round?.championshipId as string | undefined;

  const playersByTeam = useMemo(() => {
    const map = new Map<string, Player[]>();
    if (homeTeam) map.set(homeTeam.id, homeTeam.players || []);
    if (awayTeam) map.set(awayTeam.id, awayTeam.players || []);
    return map;
  }, [homeTeam, awayTeam]);

  const addEvent = (type: EventType, teamId: string) => {
    const roster = playersByTeam.get(teamId) || [];
    setEvents((prev) => [
      ...prev,
      {
        key: newKey(),
        type,
        teamId,
        playerId: roster[0]?.id || '',
        minute: 0,
      },
    ]);
  };

  const save = useMutation({
    mutationFn: () =>
      api.patch(`/matches/${id}/sheet`, {
        notes,
        homeScore: homeScore === '' ? null : Number(homeScore),
        awayScore: awayScore === '' ? null : Number(awayScore),
        status,
        events: events
          .filter((e) => e.playerId && e.teamId)
          .map((e) => ({
            type: e.type,
            teamId: e.teamId,
            playerId: e.playerId,
            minute: Number(e.minute) || 0,
            relatedPlayerId: e.type === 'GOAL' ? e.relatedPlayerId || null : null,
          })),
      }),
    onSuccess: async () => {
      setErrorMsg('');
      setSuccessMsg('Placar e estatísticas salvos no banco.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['match-sheet', id] }),
        queryClient.invalidateQueries({ queryKey: ['matches'] }),
        queryClient.invalidateQueries({ queryKey: ['standings'] }),
        queryClient.invalidateQueries({ queryKey: ['top-scorers'] }),
        queryClient.invalidateQueries({ queryKey: ['player-stats'] }),
        championshipId ? queryClient.refetchQueries({ queryKey: ['matches', championshipId] }) : Promise.resolve(),
      ]);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao salvar a súmula.'));
    },
  });

  if (isLoading) return <LoadingState message="Carregando súmula..." />;
  if (isError || !data || !homeTeam || !awayTeam) {
    return <FigmaErrorBanner message="Erro ao carregar súmula da partida." />;
  }

  const goalCount = events.filter((e) => e.type === 'GOAL').length;

  return (
    <div className="space-y-6">
      <div>
        {championshipId && (
          <Link to={`/championships/${championshipId}/partidas`} className="font-display text-sm text-liga-blue hover:underline">
            ← Voltar às partidas
          </Link>
        )}
        <AppPageHeader title="Controle da partida" description="Placar final, gols, assistências e cartões." />
      </div>

      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}

      <FigmaPanel className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <TeamBadge name={homeTeam.name} shortName={homeTeam.shortName} shieldUrl={homeTeam.shieldUrl} size="lg" />
            <span className="font-display text-2xl font-bold text-white/40">×</span>
            <TeamBadge name={awayTeam.name} shortName={awayTeam.shortName} shieldUrl={awayTeam.shieldUrl} size="lg" />
          </div>
          <Badge variant={status === 'FINISHED' ? 'success' : 'secondary'}>
            {statusLabel(status as 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'CANCELLED')}
          </Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <FigmaFormField label="Placar mandante">
            <FigmaInput
              type="number"
              min={0}
              inputMode="numeric"
              className="liga-input-dark text-center text-3xl font-bold"
              value={homeScore}
              disabled={!canEdit}
              onChange={(e) => setHomeScore(e.target.value)}
            />
          </FigmaFormField>
          <FigmaFormField label="Placar visitante">
            <FigmaInput
              type="number"
              min={0}
              inputMode="numeric"
              className="liga-input-dark text-center text-3xl font-bold"
              value={awayScore}
              disabled={!canEdit}
              onChange={(e) => setAwayScore(e.target.value)}
            />
          </FigmaFormField>
          <FigmaFormField label="Status">
            <FigmaSelect value={status} disabled={!canEdit} onChange={(e) => setStatus(e.target.value)}>
              <option value="SCHEDULED">Agendada</option>
              <option value="LIVE">Ao vivo</option>
              <option value="FINISHED">Finalizada</option>
              <option value="CANCELLED">Cancelada</option>
            </FigmaSelect>
          </FigmaFormField>
        </div>
        {goalCount > 0 && (
          <p className="font-display text-sm text-white/50">
            Gols lançados nos eventos: <span className="text-liga-blue">{goalCount}</span>
            {homeScore !== '' && awayScore !== '' && Number(homeScore) + Number(awayScore) !== goalCount
              ? ' — confira se o placar bate com a lista de gols.'
              : ''}
          </p>
        )}
      </FigmaPanel>

      <div className="grid gap-4 lg:grid-cols-2">
        {([homeTeam, awayTeam] as TeamSide[]).map((team) => (
          <FigmaPanel key={team.id} className="space-y-4">
            <div className="space-y-3">
              <TeamBadge name={team.name} shortName={team.shortName} shieldUrl={team.shieldUrl} />
              {canEdit && (
                <div className="flex flex-wrap gap-1">
                  {(['GOAL', 'ASSIST', 'YELLOW', 'RED'] as EventType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => addEvent(type, team.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 px-2 py-1 font-display text-[11px] text-white/80 hover:bg-white/10"
                    >
                      <Plus className="h-3 w-3" /> {EVENT_LABEL[type]}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ul className="max-h-40 space-y-1 overflow-y-auto text-sm text-white/70">
              {(team.players || []).length === 0 ? (
                <li>Sem atletas cadastrados neste time.</li>
              ) : (
                (team.players || []).map((p) => (
                  <li key={p.id}>#{p.number} {p.name}</li>
                ))
              )}
            </ul>
          </FigmaPanel>
        ))}
      </div>

      <FigmaPanel className="space-y-4">
        <h3 className="font-display text-lg font-semibold text-white">Eventos da partida</h3>
        {!events.length ? (
          <p className="font-display text-sm text-white/50">
            Adicione gols, assistências e cartões pelos botões acima (lista de atletas do time).
          </p>
        ) : (
          <div className="space-y-3">
            {events.map((ev) => {
              const roster = playersByTeam.get(ev.teamId) || [];
              const teamName = ev.teamId === homeTeam.id ? homeTeam.name : awayTeam.name;
              return (
                <div key={ev.key} className="grid gap-2 rounded-xl border border-white/10 bg-black/20 p-3 sm:grid-cols-[minmax(140px,0.9fr)_1.4fr_90px_auto] sm:items-end">
                  <FigmaFormField label="Tipo">
                    <FigmaSelect
                      value={ev.type}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setEvents((prev) =>
                          prev.map((x) => (x.key === ev.key ? { ...x, type: e.target.value as EventType } : x)),
                        )
                      }
                    >
                      <option value="GOAL">Gol</option>
                      <option value="ASSIST">Assistência</option>
                      <option value="YELLOW">Amarelo</option>
                      <option value="RED">Vermelho</option>
                    </FigmaSelect>
                  </FigmaFormField>
                  <FigmaFormField label={`Atleta (${teamName})`}>
                    <FigmaSelect
                      value={ev.playerId}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setEvents((prev) =>
                          prev.map((x) => (x.key === ev.key ? { ...x, playerId: e.target.value } : x)),
                        )
                      }
                    >
                      <option value="">Selecione o atleta...</option>
                      {roster.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.number} {p.name}
                        </option>
                      ))}
                    </FigmaSelect>
                  </FigmaFormField>
                  <FigmaFormField label="Minuto">
                    <FigmaInput
                      type="number"
                      min={0}
                      value={ev.minute}
                      disabled={!canEdit}
                      onChange={(e) =>
                        setEvents((prev) =>
                          prev.map((x) =>
                            x.key === ev.key ? { ...x, minute: Number(e.target.value) || 0 } : x,
                          ),
                        )
                      }
                    />
                  </FigmaFormField>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => setEvents((prev) => prev.filter((x) => x.key !== ev.key))}
                      className="mb-1 inline-flex h-11 items-center justify-center rounded-xl border border-red-400/30 px-3 text-red-300 hover:bg-red-500/10"
                      title="Remover"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                  {ev.type === 'GOAL' && (
                    <div className="sm:col-span-4">
                      <FigmaFormField label="Assistência neste gol (opcional)">
                        <FigmaSelect
                          value={ev.relatedPlayerId || ''}
                          disabled={!canEdit}
                          onChange={(e) =>
                            setEvents((prev) =>
                              prev.map((x) =>
                                x.key === ev.key
                                  ? { ...x, relatedPlayerId: e.target.value || undefined }
                                  : x,
                              ),
                            )
                          }
                        >
                          <option value="">Sem assistência</option>
                          {roster
                            .filter((p) => p.id !== ev.playerId)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                #{p.number} {p.name}
                              </option>
                            ))}
                        </FigmaSelect>
                      </FigmaFormField>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </FigmaPanel>

      <FigmaPanel>
        <FigmaFormField label="Observações">
          <textarea
            className="min-h-24 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-liga-blue"
            value={notes}
            disabled={!canEdit}
            onChange={(e) => setNotes(e.target.value)}
          />
        </FigmaFormField>
        {canEdit && (
          <button
            type="button"
            disabled={save.isPending}
            onClick={() => {
              setErrorMsg('');
              save.mutate();
            }}
            className="liga-btn-primary mt-4 disabled:opacity-60"
          >
            {save.isPending ? 'Salvando…' : 'Salvar placar e estatísticas'}
          </button>
        )}
      </FigmaPanel>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { WizardSteps } from '@/components/WizardSteps';
import { TeamBadge } from '@/components/TeamBadge';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';
import type { Championship, ChampionshipGroup, Team } from '@/types';
import { cn } from '@/utils/cn';

type Ctx = { championship: Championship; championshipId: string; canManage: boolean };

const STEPS_WITH_GROUPS = [
  { id: 'group', label: 'Grupo' },
  { id: 'teams', label: 'Equipes' },
  { id: 'details', label: 'Dados' },
  { id: 'confirm', label: 'Confirmar' },
];

const STEPS_NO_GROUPS = [
  { id: 'teams', label: 'Equipes' },
  { id: 'details', label: 'Dados' },
  { id: 'confirm', label: 'Confirmar' },
];

export default function CreateMatchPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id: routeChampId } = useParams();
  const outlet = useOutletContext<Ctx | null>();
  const championshipId = outlet?.championshipId || routeChampId || '';
  const championship = outlet?.championship;

  const [step, setStep] = useState(0);
  const [groupId, setGroupId] = useState<string>('');
  const [homeTeamId, setHomeTeamId] = useState('');
  const [awayTeamId, setAwayTeamId] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [roundNumber, setRoundNumber] = useState(1);
  const [location, setLocation] = useState('');
  const [phase, setPhase] = useState('GROUP');
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: teams } = useQuery({
    queryKey: ['teams', championshipId],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId } }).then((r) => r.data),
    enabled: !!championshipId,
  });

  const { data: bracket } = useQuery({
    queryKey: ['bracket', championshipId],
    queryFn: () =>
      api
        .get<{ groups: ChampionshipGroup[] }>(`/championships/${championshipId}/bracket`)
        .then((r) => r.data),
    enabled: !!championshipId,
  });

  const groups = useMemo(() => {
    const list = (bracket?.groups || []).map((g) => ({
      id: String((g as ChampionshipGroup & { id?: string }).id),
      name: String(g.name),
      teams: g.teams || [],
    }));
    return list.filter((g) => g.id);
  }, [bracket]);

  const hasGroups = groups.length > 0 && (championship?.format === 'GROUPS_CUP' || groups.some((g) => (g.teams?.length || 0) > 0));
  const steps = hasGroups ? STEPS_WITH_GROUPS : STEPS_NO_GROUPS;

  const groupTeams = useMemo(() => {
    if (!hasGroups) return teams || [];
    if (!groupId) return [];
    const fromGroup = groups.find((g) => g.id === groupId)?.teams || [];
    if (fromGroup.length) {
      const ids = new Set(fromGroup.map((t) => t.id));
      return (teams || []).filter((t) => ids.has(t.id) || t.groupId === groupId);
    }
    return (teams || []).filter((t) => t.groupId === groupId);
  }, [hasGroups, groupId, groups, teams]);

  const home = (teams || []).find((t) => t.id === homeTeamId);
  const away = (teams || []).find((t) => t.id === awayTeamId);
  const selectedGroup = groups.find((g) => g.id === groupId);

  useEffect(() => {
    if (homeTeamId && awayTeamId && homeTeamId === awayTeamId) setAwayTeamId('');
  }, [homeTeamId, awayTeamId]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/matches', {
        championshipId,
        homeTeamId,
        awayTeamId,
        scheduledAt: new Date(scheduledAt).toISOString(),
        roundNumber: roundNumber || 1,
        status: 'SCHEDULED',
        // location/phase are UX fields; only send if API accepts extras (ignored otherwise)
      }),
    onSuccess: async (res) => {
      setErrorMsg('');
      setSuccessMsg('Partida criada! Abrindo súmula…');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['matches', championshipId] }),
        queryClient.invalidateQueries({ queryKey: ['standings', championshipId] }),
        queryClient.invalidateQueries({ queryKey: ['rounds', championshipId] }),
      ]);
      const matchId = res.data?.id;
      setTimeout(
        () => navigate(matchId ? `/matches/${matchId}/sheet` : `/championships/${championshipId}/partidas`),
        500,
      );
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao salvar a partida.'));
    },
  });

  if (!championshipId) {
    return (
      <div>
        <FigmaErrorBanner message="Abra um torneio e use Jogos → Partidas → Criar partida." />
        <Link to="/championships" className="liga-btn-primary mt-4 inline-flex text-sm">
          Ir para torneios
        </Link>
      </div>
    );
  }

  const goNext = () => {
    setErrorMsg('');
    const current = steps[step]?.id;
    if (current === 'group' && !groupId) {
      setErrorMsg('Selecione um grupo para continuar.');
      return;
    }
    if (current === 'teams') {
      if (!homeTeamId || !awayTeamId) {
        setErrorMsg('Selecione mandante e visitante.');
        return;
      }
      if (homeTeamId === awayTeamId) {
        setErrorMsg('As equipes devem ser diferentes.');
        return;
      }
    }
    if (current === 'details') {
      if (!scheduledAt) {
        setErrorMsg('Informe data e horário.');
        return;
      }
    }
    if (current === 'confirm') {
      mutation.mutate();
      return;
    }
    setStep((s) => Math.min(s + 1, steps.length - 1));
  };

  const goBack = () => {
    setErrorMsg('');
    if (step === 0) {
      navigate(`/championships/${championshipId}/partidas`);
      return;
    }
    setStep((s) => Math.max(0, s - 1));
  };

  return (
    <div className="mx-auto max-w-3xl">
      <h2 className="font-display text-2xl font-semibold text-white">Nova partida</h2>
      <p className="mt-1 font-display text-sm text-white/55">
        Fluxo guiado: {hasGroups ? 'grupo → equipes → dados → confirmação' : 'equipes → dados → confirmação'}.
      </p>

      <div className="mt-6">
        <WizardSteps steps={steps} current={step} onStepClick={setStep} />
      </div>

      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}

      {steps[step]?.id === 'group' && (
        <FigmaPanel className="space-y-4">
          <p className="font-display text-sm text-white/60">Selecione o grupo da partida. Só as equipes desse grupo aparecerão no próximo passo.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => {
              const count = g.teams?.length || (teams || []).filter((t) => t.groupId === g.id).length;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGroupId(g.id);
                    setHomeTeamId('');
                    setAwayTeamId('');
                  }}
                  className={cn(
                    'rounded-2xl border px-4 py-4 text-left transition',
                    groupId === g.id
                      ? 'border-liga-blue bg-liga-blue/15 ring-1 ring-liga-blue/40'
                      : 'border-white/10 bg-white/5 hover:border-white/25',
                  )}
                >
                  <p className="font-display text-lg font-semibold text-white">{g.name}</p>
                  <p className="mt-1 font-display text-xs text-white/50">{count} equipe(s)</p>
                </button>
              );
            })}
          </div>
          {!groups.length && (
            <p className="font-display text-sm text-amber-200">
              Nenhum grupo sorteado. Faça o sorteio na visão geral ou cadastre partidas sem filtro de grupo.
            </p>
          )}
        </FigmaPanel>
      )}

      {steps[step]?.id === 'teams' && (
        <FigmaPanel className="space-y-5">
          {hasGroups && (
            <p className="font-display text-sm text-white/55">
              Grupo <span className="text-white">{selectedGroup?.name || '—'}</span> · {groupTeams.length} equipes
            </p>
          )}
          <TeamSelectGrid
            label="Mandante"
            teams={groupTeams}
            value={homeTeamId}
            excludeId={awayTeamId}
            onChange={setHomeTeamId}
          />
          <TeamSelectGrid
            label="Visitante"
            teams={groupTeams}
            value={awayTeamId}
            excludeId={homeTeamId}
            onChange={setAwayTeamId}
          />
          {!groupTeams.length && (
            <p className="font-display text-sm text-amber-200">
              Nenhuma equipe neste grupo.{' '}
              <Link to={`/teams/new?championshipId=${championshipId}`} className="underline">
                Incluir time
              </Link>
            </p>
          )}
          {(home || away) && (
            <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-liga-blue/10 px-4 py-3">
              {home ? <TeamBadge name={home.name} shortName={home.shortName} shieldUrl={home.shieldUrl} /> : <span className="text-white/40">—</span>}
              <span className="font-display text-xl text-white/40">×</span>
              {away ? <TeamBadge name={away.name} shortName={away.shortName} shieldUrl={away.shieldUrl} /> : <span className="text-white/40">—</span>}
            </div>
          )}
        </FigmaPanel>
      )}

      {steps[step]?.id === 'details' && (
        <FigmaPanel className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Data e horário">
              <FigmaInput type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
            </FigmaFormField>
            <FigmaFormField label="Rodada">
              <FigmaInput
                type="number"
                min={1}
                inputMode="numeric"
                value={roundNumber}
                onChange={(e) => setRoundNumber(Number(e.target.value) || 1)}
              />
            </FigmaFormField>
            <FigmaFormField label="Local (opcional)">
              <FigmaInput value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Campo / ginásio" />
            </FigmaFormField>
            <FigmaFormField label="Fase">
              <FigmaSelect value={phase} onChange={(e) => setPhase(e.target.value)}>
                <option value="GROUP">Fase de grupos</option>
                <option value="LEAGUE">Pontos corridos</option>
                <option value="ROUND_OF_16">Oitavas</option>
                <option value="QUARTER">Quartas</option>
                <option value="SEMI">Semifinal</option>
                <option value="FINAL">Final</option>
              </FigmaSelect>
            </FigmaFormField>
          </div>
        </FigmaPanel>
      )}

      {steps[step]?.id === 'confirm' && (
        <FigmaPanel className="space-y-4">
          <h3 className="font-display text-lg font-semibold text-white">Resumo da partida</h3>
          <dl className="grid gap-3 sm:grid-cols-2">
            {hasGroups && (
              <div>
                <dt className="font-display text-xs uppercase tracking-wide text-white/45">Grupo</dt>
                <dd className="font-display text-white">{selectedGroup?.name || '—'}</dd>
              </div>
            )}
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Mandante</dt>
              <dd className="font-display text-white">{home?.name || '—'}</dd>
            </div>
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Visitante</dt>
              <dd className="font-display text-white">{away?.name || '—'}</dd>
            </div>
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Data</dt>
              <dd className="font-display text-white">
                {scheduledAt ? new Date(scheduledAt).toLocaleString('pt-BR') : '—'}
              </dd>
            </div>
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Rodada</dt>
              <dd className="font-display text-white">{roundNumber}</dd>
            </div>
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Local</dt>
              <dd className="font-display text-white">{location || '—'}</dd>
            </div>
            <div>
              <dt className="font-display text-xs uppercase tracking-wide text-white/45">Fase</dt>
              <dd className="font-display text-white">{phase}</dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-liga-blue/10 px-4 py-3">
            {home && <TeamBadge name={home.name} shortName={home.shortName} shieldUrl={home.shieldUrl} />}
            <span className="font-display text-xl text-white/40">×</span>
            {away && <TeamBadge name={away.name} shortName={away.shortName} shieldUrl={away.shieldUrl} />}
          </div>
        </FigmaPanel>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={goBack}
          className="rounded-xl border border-white/20 px-5 py-3 font-display text-sm text-white hover:bg-white/10"
        >
          {step === 0 ? 'Cancelar' : 'Voltar'}
        </button>
        <button
          type="button"
          onClick={goNext}
          disabled={mutation.isPending}
          className="rounded-xl bg-liga-blue px-5 py-3 font-display text-sm font-semibold text-white hover:bg-liga-blue/90 disabled:opacity-60"
        >
          {steps[step]?.id === 'confirm'
            ? mutation.isPending
              ? 'Salvando…'
              : 'Confirmar e salvar'
            : 'Continuar'}
        </button>
      </div>
    </div>
  );
}

function TeamSelectGrid({
  label,
  teams,
  value,
  excludeId,
  onChange,
}: {
  label: string;
  teams: Team[];
  value: string;
  excludeId?: string;
  onChange: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 font-display text-sm font-semibold text-white">{label}</p>
      <div className="grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
        {teams
          .filter((t) => t.id !== excludeId)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange(t.id)}
              className={cn(
                'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition',
                value === t.id
                  ? 'border-liga-blue bg-liga-blue/15'
                  : 'border-white/10 bg-white/5 hover:border-white/25',
              )}
            >
              <TeamBadge name={t.name} shortName={t.shortName} shieldUrl={t.shieldUrl} size="sm" />
            </button>
          ))}
      </div>
    </div>
  );
}

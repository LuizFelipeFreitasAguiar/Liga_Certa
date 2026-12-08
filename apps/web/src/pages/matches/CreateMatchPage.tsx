import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { TeamBadge, TeamPicker } from '@/components/TeamBadge';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';
import type { Championship, Team } from '@/types';

const schema = z
  .object({
    championshipId: z.string().uuid('Torneio obrigatório'),
    homeTeamId: z.string().uuid('Selecione o time mandante'),
    awayTeamId: z.string().uuid('Selecione o time visitante'),
    scheduledAt: z.string().min(1, 'Informe data e hora'),
    roundNumber: z.coerce.number().int().min(1).optional(),
    homeScore: z.coerce.number().int().min(0).optional(),
    awayScore: z.coerce.number().int().min(0).optional(),
    status: z.enum(['SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED']),
  })
  .refine((d) => d.homeTeamId !== d.awayTeamId, {
    message: 'Mandante e visitante devem ser times diferentes',
    path: ['awayTeamId'],
  });

type FormData = z.infer<typeof schema>;

export default function CreateMatchPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { id: routeChampId } = useParams();
  const [searchParams] = useSearchParams();
  const championshipId = routeChampId || searchParams.get('championshipId') || '';

  const { data: championship, isError: champError } = useQuery({
    queryKey: ['championship', championshipId],
    queryFn: () => api.get<Championship>(`/championships/${championshipId}`).then((r) => r.data),
    enabled: !!championshipId,
  });

  const { data: teams } = useQuery({
    queryKey: ['teams', championshipId],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId } }).then((r) => r.data),
    enabled: !!championshipId,
  });

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: 'SCHEDULED',
      roundNumber: 1,
      championshipId: championshipId || undefined,
    },
  });

  const homeTeamId = watch('homeTeamId');
  const awayTeamId = watch('awayTeamId');

  useEffect(() => {
    if (championshipId) setValue('championshipId', championshipId);
  }, [championshipId, setValue]);

  useEffect(() => {
    if (homeTeamId && awayTeamId && homeTeamId === awayTeamId) {
      setValue('awayTeamId', '' as FormData['awayTeamId']);
    }
  }, [homeTeamId, awayTeamId, setValue]);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/matches', {
        ...data,
        scheduledAt: new Date(data.scheduledAt).toISOString(),
        roundNumber: data.roundNumber ?? 1,
      }),
    onSuccess: async (res) => {
      setErrorMsg('');
      setSuccessMsg('Partida salva! Abrindo controle de placar…');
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
        <FigmaErrorBanner message="Abra um torneio e use Partidas → Criar partida." />
        <Link to="/championships" className="liga-btn-primary mt-4 inline-flex text-sm">
          Ir para torneios
        </Link>
      </div>
    );
  }

  if (champError) return <FigmaErrorBanner message="Torneio não encontrado." />;

  const home = teams?.find((t) => t.id === homeTeamId);
  const away = teams?.find((t) => t.id === awayTeamId);

  return (
    <div className="mx-auto max-w-3xl">
      <Link to={`/championships/${championshipId}/partidas`} className="font-display text-sm text-liga-blue hover:underline">
        ← Partidas de {championship?.name || 'torneio'}
      </Link>
      <h1 className="mt-3 font-display text-3xl font-semibold text-white">Nova partida</h1>
      <p className="mt-1 font-display text-white/60">Times diferentes. Depois lance gols, assistências e cartões na súmula.</p>
      {successMsg && <div className="mt-4"><FigmaSuccessBanner message={successMsg} /></div>}
      {errorMsg && <div className="mt-4"><FigmaErrorBanner message={errorMsg} /></div>}

      <form
        onSubmit={handleSubmit((d) => {
          setErrorMsg('');
          mutation.mutate(d);
        })}
        className="mt-8 space-y-6"
      >
        <input type="hidden" {...register('championshipId')} />
        <input type="hidden" {...register('homeTeamId')} />
        <input type="hidden" {...register('awayTeamId')} />

        <FigmaPanel className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <FigmaFormField label="Rodada" error={errors.roundNumber?.message}>
              <FigmaInput type="number" min={1} inputMode="numeric" {...register('roundNumber')} />
            </FigmaFormField>
            <div className="sm:col-span-2">
              <FigmaFormField label="Data e hora" error={errors.scheduledAt?.message}>
                <FigmaInput type="datetime-local" {...register('scheduledAt')} />
              </FigmaFormField>
            </div>
          </div>

          <TeamPicker
            label="Mandante"
            teams={teams || []}
            value={homeTeamId}
            onChange={(id) => setValue('homeTeamId', id, { shouldValidate: true })}
            excludeId={awayTeamId}
            error={errors.homeTeamId?.message}
          />
          <TeamPicker
            label="Visitante"
            teams={teams || []}
            value={awayTeamId}
            onChange={(id) => setValue('awayTeamId', id, { shouldValidate: true })}
            excludeId={homeTeamId}
            error={errors.awayTeamId?.message}
          />

          {(home || away) && (
            <div className="flex flex-wrap items-center justify-center gap-4 rounded-xl bg-liga-blue/10 px-4 py-3">
              {home ? <TeamBadge name={home.name} shortName={home.shortName} shieldUrl={home.shieldUrl} /> : <span className="text-white/40">—</span>}
              <span className="font-display text-xl text-white/40">×</span>
              {away ? <TeamBadge name={away.name} shortName={away.shortName} shieldUrl={away.shieldUrl} /> : <span className="text-white/40">—</span>}
            </div>
          )}

          {!(teams?.length) && (
            <p className="font-display text-sm text-amber-300">
              Cadastre times neste torneio antes de criar partidas.{' '}
              <Link to={`/teams/new?championshipId=${championshipId}`} className="underline">
                Incluir time
              </Link>
            </p>
          )}
        </FigmaPanel>

        <FigmaPanel className="space-y-4">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-white/60">
            Placar (opcional — detalhe na súmula)
          </p>
          <div className="grid grid-cols-2 gap-4">
            <FigmaFormField label="Gols mandante">
              <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-3xl font-bold" {...register('homeScore')} />
            </FigmaFormField>
            <FigmaFormField label="Gols visitante">
              <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-3xl font-bold" {...register('awayScore')} />
            </FigmaFormField>
          </div>
          <FigmaFormField label="Status">
            <FigmaSelect {...register('status')}>
              <option value="SCHEDULED">Agendada</option>
              <option value="LIVE">Ao vivo</option>
              <option value="FINISHED">Finalizada</option>
              <option value="CANCELLED">Cancelada</option>
            </FigmaSelect>
          </FigmaFormField>
        </FigmaPanel>

        <FigmaFormActions
          onCancel={() => navigate(`/championships/${championshipId}/partidas`)}
          submitLabel="Salvar partida"
          loading={mutation.isPending}
        />
      </form>
    </div>
  );
}

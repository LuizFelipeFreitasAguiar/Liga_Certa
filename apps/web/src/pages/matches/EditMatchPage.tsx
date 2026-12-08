import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import { Link } from 'react-router-dom';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
} from '@/components/layout/FigmaAppUI';
import { TeamPicker } from '@/components/TeamBadge';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Team } from '@/types';

const schema = z
  .object({
    championshipId: z.string().uuid().optional(),
    homeTeamId: z.string().uuid(),
    awayTeamId: z.string().uuid(),
    scheduledAt: z.string().min(1),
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

export default function EditMatchPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const backChampionshipId = searchParams.get('championshipId');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['match', id],
    queryFn: () => api.get(`/matches/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  const { register, handleSubmit, reset, control, setValue, watch, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const championshipId = useWatch({ control, name: 'championshipId' });
  const homeTeamId = watch('homeTeamId');
  const awayTeamId = watch('awayTeamId');

  const { data: teams } = useQuery({
    queryKey: ['teams', championshipId || 'all'],
    queryFn: () =>
      api
        .get<Team[]>('/teams', championshipId ? { params: { championshipId } } : undefined)
        .then((r) => r.data),
  });

  const { data: championships } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get('/championships').then((r) => r.data),
  });

  const filteredTeams = teams ?? [];

  useEffect(() => {
    if (data) {
      const dt = new Date(data.scheduledAt);
      const local = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      const champId =
        data.championshipId ??
        data.homeTeam?.championshipId ??
        teams?.find((t) => t.id === data.homeTeamId)?.championshipId;
      reset({
        championshipId: champId,
        homeTeamId: data.homeTeamId,
        awayTeamId: data.awayTeamId,
        scheduledAt: local,
        roundNumber: data.roundNumber ?? data.round?.number ?? 1,
        homeScore: data.homeScore ?? undefined,
        awayScore: data.awayScore ?? undefined,
        status: data.status,
      });
    }
  }, [data, reset, teams]);

  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      api.patch(`/matches/${id}`, {
        ...form,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
      }),
    onSuccess: async (_res, vars) => {
      const champId = backChampionshipId || vars.championshipId;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['matches'] }),
        queryClient.invalidateQueries({ queryKey: ['standings'] }),
        queryClient.invalidateQueries({ queryKey: ['match', id] }),
        champId ? queryClient.refetchQueries({ queryKey: ['matches', champId] }) : Promise.resolve(),
        champId ? queryClient.refetchQueries({ queryKey: ['standings', champId] }) : Promise.resolve(),
      ]);
      navigate(champId ? `/championships/${champId}/partidas` : '/championships');
    },
  });

  if (isLoading) return <LoadingState message="Carregando..." />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar partida." />;

  return (
    <div>
      <AppPageHeader title="Editar Partida" description="Ajuste placar e dados da partida." />
      <FigmaPanel className="max-w-2xl">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <FigmaFormField label="Campeonato">
            <FigmaSelect
              {...register('championshipId')}
              onChange={(e) => {
                setValue('championshipId', e.target.value);
                setValue('homeTeamId', '' as FormData['homeTeamId']);
                setValue('awayTeamId', '' as FormData['awayTeamId']);
              }}
            >
              <option value="">Selecione...</option>
              {championships?.map((c: { id: string; name: string }) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Rodada" error={errors.roundNumber?.message}>
            <FigmaInput type="number" min={1} inputMode="numeric" {...register('roundNumber')} />
          </FigmaFormField>
          <input type="hidden" {...register('homeTeamId')} />
          <input type="hidden" {...register('awayTeamId')} />
          <TeamPicker
            label="Mandante"
            teams={filteredTeams}
            value={homeTeamId}
            excludeId={awayTeamId}
            onChange={(tid) => setValue('homeTeamId', tid, { shouldValidate: true })}
            error={errors.homeTeamId?.message}
          />
          <TeamPicker
            label="Visitante"
            teams={filteredTeams}
            value={awayTeamId}
            excludeId={homeTeamId}
            onChange={(tid) => setValue('awayTeamId', tid, { shouldValidate: true })}
            error={errors.awayTeamId?.message}
          />
          <p className="font-display text-sm text-white/60">
            Para gols, assistências e cartões use a{' '}
            <Link to={`/matches/${id}/sheet`} className="text-liga-blue hover:underline">
              súmula / controle da partida
            </Link>
            .
          </p>
          <FigmaFormField label="Data e hora" error={errors.scheduledAt?.message}>
            <FigmaInput type="datetime-local" {...register('scheduledAt')} />
          </FigmaFormField>
          <div className="rounded-xl border border-liga-blue/30 bg-liga-blue/10 p-4">
            <p className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-liga-blue">
              Placar rápido
            </p>
            <div className="grid grid-cols-2 gap-4">
              <FigmaFormField label="Gols mandante">
                <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-3xl font-bold" {...register('homeScore')} />
              </FigmaFormField>
              <FigmaFormField label="Gols visitante">
                <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-3xl font-bold" {...register('awayScore')} />
              </FigmaFormField>
            </div>
          </div>
          <FigmaFormField label="Status">
            <FigmaSelect {...register('status')}>
              <option value="SCHEDULED">Agendada</option>
              <option value="LIVE">Ao vivo</option>
              <option value="FINISHED">Finalizada</option>
              <option value="CANCELLED">Cancelada</option>
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormActions onCancel={() => navigate(-1)} submitLabel="Salvar" loading={mutation.isPending} />
        </form>
      </FigmaPanel>
    </div>
  );
}

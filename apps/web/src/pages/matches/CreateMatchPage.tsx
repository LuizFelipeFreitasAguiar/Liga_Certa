import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
} from '@/components/layout/FigmaAppUI';
import api from '@/api/client';
import type { Championship, Team } from '@/types';

const schema = z.object({
  championshipId: z.string().uuid('Torneio obrigatório'),
  homeTeamId: z.string().uuid('Selecione o time mandante'),
  awayTeamId: z.string().uuid('Selecione o time visitante'),
  scheduledAt: z.string().min(1, 'Informe data e hora'),
  roundNumber: z.coerce.number().int().min(1).optional(),
  homeScore: z.coerce.number().int().min(0).optional(),
  awayScore: z.coerce.number().int().min(0).optional(),
  status: z.enum(['SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED']),
}).refine((d) => d.homeTeamId !== d.awayTeamId, {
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

  const { register, handleSubmit, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      status: 'SCHEDULED',
      roundNumber: 1,
      championshipId: championshipId || undefined,
    },
  });

  useEffect(() => {
    if (championshipId) setValue('championshipId', championshipId);
  }, [championshipId, setValue]);

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/matches', {
        ...data,
        scheduledAt: new Date(data.scheduledAt).toISOString(),
        roundNumber: data.roundNumber ?? 1,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['matches'] });
      queryClient.invalidateQueries({ queryKey: ['standings'] });
      navigate(`/championships/${championshipId}/partidas`);
    },
  });

  if (!championshipId) {
    return (
      <div>
        <AppPageHeader title="Nova partida" description="Escolha um torneio primeiro." />
        <FigmaErrorBanner message="Abra um torneio e use Partidas → Criar partida." />
        <Link to="/championships" className="liga-btn-primary mt-4 inline-flex text-sm">
          Ir para torneios
        </Link>
      </div>
    );
  }

  if (champError) {
    return <FigmaErrorBanner message="Torneio não encontrado." />;
  }

  return (
    <div>
      <div className="mb-4">
        <Link to={`/championships/${championshipId}/partidas`} className="font-display text-sm text-liga-blue hover:underline">
          ← Partidas de {championship?.name || 'torneio'}
        </Link>
      </div>
      <AppPageHeader
        title="Nova partida"
        description={championship ? `Torneio: ${championship.name}` : 'Cadastre um confronto deste campeonato.'}
      />
      <FigmaPanel className="max-w-2xl">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <input type="hidden" {...register('championshipId')} />
          <FigmaFormField label="Torneio">
            <FigmaInput value={championship?.name || '…'} disabled readOnly />
          </FigmaFormField>
          <FigmaFormField label="Rodada" error={errors.roundNumber?.message}>
            <FigmaInput type="number" min={1} inputMode="numeric" {...register('roundNumber')} />
          </FigmaFormField>
          <FigmaFormField label="Time mandante" error={errors.homeTeamId?.message}>
            <FigmaSelect {...register('homeTeamId')}>
              <option value="">Selecione...</option>
              {(teams ?? []).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Time visitante" error={errors.awayTeamId?.message}>
            <FigmaSelect {...register('awayTeamId')}>
              <option value="">Selecione...</option>
              {(teams ?? []).map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          {!(teams?.length) && (
            <p className="font-display text-sm text-amber-300">
              Cadastre times neste torneio antes de criar partidas.
            </p>
          )}
          <FigmaFormField label="Data e hora" error={errors.scheduledAt?.message}>
            <FigmaInput type="datetime-local" {...register('scheduledAt')} />
          </FigmaFormField>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-white/60">
              Placar rápido (opcional)
            </p>
            <div className="grid grid-cols-2 gap-4">
              <FigmaFormField label="Gols mandante">
                <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-2xl font-bold" {...register('homeScore')} />
              </FigmaFormField>
              <FigmaFormField label="Gols visitante">
                <FigmaInput type="number" min={0} inputMode="numeric" className="liga-input-dark text-center text-2xl font-bold" {...register('awayScore')} />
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
          <FigmaFormActions
            onCancel={() => navigate(`/championships/${championshipId}/partidas`)}
            submitLabel="Cadastrar partida"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

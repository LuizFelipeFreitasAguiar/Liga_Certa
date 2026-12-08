import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
} from '@/components/layout/FigmaAppUI';
import api from '@/api/client';
import type { Team } from '@/types';

const schema = z.object({
  championshipId: z.string().uuid('Selecione o campeonato'),
  homeTeamId: z.string().uuid('Selecione o time mandante'),
  awayTeamId: z.string().uuid('Selecione o time visitante'),
  scheduledAt: z.string().min(1, 'Informe data e hora'),
  roundNumber: z.coerce.number().int().min(1).optional(),
  homeScore: z.coerce.number().int().min(0).optional(),
  awayScore: z.coerce.number().int().min(0).optional(),
  status: z.enum(['SCHEDULED', 'LIVE', 'FINISHED', 'CANCELLED']),
});

type FormData = z.infer<typeof schema>;

export default function CreateMatchPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: championships } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get('/championships').then((r) => r.data),
  });

  const { data: teams } = useQuery({
    queryKey: ['teams'],
    queryFn: () => api.get<Team[]>('/teams').then((r) => r.data),
  });

  const { register, handleSubmit, control, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { status: 'SCHEDULED', roundNumber: 1 },
  });

  const championshipId = useWatch({ control, name: 'championshipId' });
  const filteredTeams = (teams ?? []).filter((t) => !championshipId || t.championshipId === championshipId);

  useEffect(() => {
    setValue('homeTeamId', '' as FormData['homeTeamId']);
    setValue('awayTeamId', '' as FormData['awayTeamId']);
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
      navigate('/matches');
    },
  });

  return (
    <div>
      <AppPageHeader title="Nova Partida" description="Cadastre um jogo com placar opcional." />
      <FigmaPanel className="max-w-2xl">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <FigmaFormField label="Campeonato" error={errors.championshipId?.message}>
            <FigmaSelect {...register('championshipId')}>
              <option value="">Selecione...</option>
              {championships?.map((c: { id: string; name: string }) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Rodada" error={errors.roundNumber?.message}>
            <FigmaInput type="number" min={1} inputMode="numeric" {...register('roundNumber')} />
          </FigmaFormField>
          <FigmaFormField label="Time mandante" error={errors.homeTeamId?.message}>
            <FigmaSelect {...register('homeTeamId')} disabled={!championshipId}>
              <option value="">Selecione...</option>
              {filteredTeams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Time visitante" error={errors.awayTeamId?.message}>
            <FigmaSelect {...register('awayTeamId')} disabled={!championshipId}>
              <option value="">Selecione...</option>
              {filteredTeams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Data e hora" error={errors.scheduledAt?.message}>
            <FigmaInput type="datetime-local" {...register('scheduledAt')} />
          </FigmaFormField>
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <p className="mb-3 font-display text-sm font-semibold uppercase tracking-wide text-white/60">
              Placar rápido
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
          <FigmaFormActions onCancel={() => navigate(-1)} submitLabel="Cadastrar partida" loading={mutation.isPending} />
        </form>
      </FigmaPanel>
    </div>
  );
}

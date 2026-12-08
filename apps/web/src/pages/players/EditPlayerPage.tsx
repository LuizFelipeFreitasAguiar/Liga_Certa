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
  FigmaFormActions,
  FigmaErrorBanner,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import { getAuthUser } from '@/utils/auth';

const schema = z.object({
  name: z.string().min(2),
  number: z.coerce.number().int().min(1).max(99),
  position: z.string().min(2),
});

type FormData = z.infer<typeof schema>;

export default function EditPlayerPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const fallbackTeamId = searchParams.get('teamId') || user?.teamId || '';

  const { data: players, isLoading, isError } = useQuery({
    queryKey: ['players', fallbackTeamId || 'self'],
    queryFn: () =>
      api
        .get('/players', fallbackTeamId ? { params: { teamId: fallbackTeamId } } : undefined)
        .then((r) => r.data),
  });

  const data = (players as Array<{ id: string; name: string; number: number; position: string; teamId: string }> | undefined)?.find(
    (p) => p.id === id,
  );
  const teamId = data?.teamId || fallbackTeamId;

  const { register, handleSubmit, reset, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (data) reset({ name: data.name, number: data.number, position: data.position });
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: (form: FormData) => api.patch(`/players/${id}`, form),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['players'] }),
        teamId ? queryClient.invalidateQueries({ queryKey: ['team', teamId] }) : Promise.resolve(),
        teamId ? queryClient.refetchQueries({ queryKey: ['team', teamId] }) : Promise.resolve(),
      ]);
      navigate(teamId ? `/teams/${teamId}` : '/players');
    },
  });

  if (isLoading) return <LoadingState message="Carregando..." />;
  if (isError || !data) return <FigmaErrorBanner message="Erro ao carregar atleta." />;

  return (
    <div>
      {teamId && (
        <Link to={`/teams/${teamId}`} className="mb-4 inline-block font-display text-sm text-liga-blue hover:underline">
          ← Voltar ao elenco
        </Link>
      )}
      <AppPageHeader title="Editar atleta" />
      <FigmaPanel className="max-w-2xl">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <FigmaFormField label="Nome" error={errors.name?.message}>
            <FigmaInput {...register('name')} />
          </FigmaFormField>
          <FigmaFormField label="Número" error={errors.number?.message}>
            <FigmaInput type="number" {...register('number')} />
          </FigmaFormField>
          <FigmaFormField label="Posição" error={errors.position?.message}>
            <FigmaInput {...register('position')} />
          </FigmaFormField>
          <FigmaFormActions
            onCancel={() => {
              if (teamId) navigate(`/teams/${teamId}`);
              else navigate('/players');
            }}
            submitLabel="Salvar"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

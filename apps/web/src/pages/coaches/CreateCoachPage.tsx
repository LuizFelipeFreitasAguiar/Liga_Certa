import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';
import { getAuthUser } from '@/utils/auth';

const schema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  teamId: z.string().uuid('Time obrigatório'),
});

type FormData = z.infer<typeof schema>;

export default function CreateCoachPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const teamId = searchParams.get('teamId') || user?.teamId || '';
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: team } = useQuery({
    queryKey: ['team', teamId],
    queryFn: () => api.get(`/teams/${teamId}`).then((r) => r.data),
    enabled: !!teamId,
  });

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { teamId },
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) => api.post('/coaches', data),
    onSuccess: async (_res, vars) => {
      setErrorMsg('');
      setSuccessMsg('Técnico cadastrado com sucesso!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['coaches'] }),
        queryClient.invalidateQueries({ queryKey: ['team', vars.teamId] }),
        queryClient.refetchQueries({ queryKey: ['team', vars.teamId] }),
      ]);
      setTimeout(() => navigate(`/teams/${vars.teamId}`), 500);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao cadastrar técnico.'));
    },
  });

  if (!teamId) {
    return (
      <div>
        <AppPageHeader title="Nova comissão" />
        <FigmaErrorBanner message="Abra o time para cadastrar a comissão." />
        <Link to="/meu-time" className="liga-btn-primary mt-4 inline-flex text-sm">Ir para meu time</Link>
      </div>
    );
  }

  return (
    <div>
      <Link to={`/teams/${teamId}`} className="mb-4 inline-block font-display text-sm text-liga-blue hover:underline">
        ← Voltar ao time {team?.name || ''}
      </Link>
      <AppPageHeader title="Nova comissão" description={`Cadastro no time ${team?.name || ''}.`} />
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}
      <FigmaPanel className="max-w-2xl">
        <form
          onSubmit={handleSubmit((d) => {
            setErrorMsg('');
            mutation.mutate(d);
          })}
          className="space-y-6"
        >
          <input type="hidden" {...register('teamId')} />
          <FigmaFormField label="Time">
            <FigmaInput value={team?.name || '…'} disabled readOnly />
          </FigmaFormField>
          <FigmaFormField label="Nome do técnico" error={errors.name?.message}>
            <FigmaInput placeholder="Nome completo" {...register('name')} />
          </FigmaFormField>
          <FigmaFormActions
            onCancel={() => navigate(`/teams/${teamId}`)}
            submitLabel="Salvar técnico"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

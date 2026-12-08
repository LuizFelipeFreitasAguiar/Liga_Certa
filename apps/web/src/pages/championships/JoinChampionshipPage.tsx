import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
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
import { getAuthUser, setAuthUser } from '@/utils/auth';

const schema = z.object({
  code: z.string().min(3, 'Informe o código do torneio'),
  teamName: z.string().min(2, 'Nome do time obrigatório').optional().or(z.literal('')),
  shortName: z.string().min(2, 'Sigla obrigatória').max(6).optional().or(z.literal('')),
});

type FormData = z.infer<typeof schema>;

export default function JoinChampionshipPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const needsTeamData = !user?.teamId;
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { code: '', teamName: '', shortName: '' },
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/invite/join', {
        code: data.code.trim(),
        teamName: data.teamName || undefined,
        shortName: data.shortName || undefined,
      }),
    onSuccess: async (res) => {
      setErrorMsg('');
      setSuccessMsg('Entrada confirmada! Abrindo o torneio…');
      const next = res.data;
      if (user && next?.teamId) {
        setAuthUser({ ...user, teamId: next.teamId });
      }
      await Promise.all([
        queryClient.invalidateQueries(),
        queryClient.refetchQueries({ queryKey: ['championships'] }),
      ]);
      setTimeout(
        () => navigate(next?.championshipId ? `/championships/${next.championshipId}` : '/dashboard'),
        500,
      );
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Não foi possível entrar no torneio. Verifique o código.'));
    },
  });

  return (
    <div>
      <AppPageHeader
        title="Entrar no torneio"
        description="Use o código que a organização enviou. Seu e-mail cuida só do seu time."
      />
      {successMsg && (
        <div className="mb-4">
          <FigmaSuccessBanner message={successMsg} />
        </div>
      )}
      {errorMsg && (
        <div className="mb-4">
          <FigmaErrorBanner message={errorMsg} />
        </div>
      )}
      <FigmaPanel className="max-w-xl">
        <form
          onSubmit={handleSubmit((d) => {
            setErrorMsg('');
            mutation.mutate(d);
          })}
          className="space-y-4"
        >
          <FigmaFormField label="Código do torneio" error={errors.code?.message}>
            <FigmaInput placeholder="Ex.: liga-certa-demo-abc123" {...register('code')} />
          </FigmaFormField>
          {needsTeamData && (
            <>
              <FigmaFormField label="Nome do seu time" error={errors.teamName?.message}>
                <FigmaInput placeholder="Ex.: Águias FC" {...register('teamName')} />
              </FigmaFormField>
              <FigmaFormField label="Sigla" error={errors.shortName?.message}>
                <FigmaInput placeholder="Ex.: AGU" maxLength={6} {...register('shortName')} />
              </FigmaFormField>
            </>
          )}
          <FigmaFormActions
            onCancel={() => navigate('/dashboard')}
            submitLabel="Entrar no torneio"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

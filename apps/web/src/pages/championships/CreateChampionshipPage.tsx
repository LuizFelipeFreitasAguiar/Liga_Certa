import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';

const schema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  season: z.string().min(4, 'Informe a temporada'),
  format: z.enum(['LEAGUE', 'CUP', 'GROUPS_CUP']),
  groupCount: z.coerce.number().int().min(2).max(16).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

type FormData = z.infer<typeof schema>;

export default function CreateChampionshipPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const { register, handleSubmit, control, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { format: 'LEAGUE', groupCount: 4 },
  });

  const format = useWatch({ control, name: 'format' });

  const mutation = useMutation({
    mutationFn: (data: FormData) => api.post('/championships', data),
    onSuccess: async (res) => {
      setErrorMsg('');
      setSuccessMsg('Campeonato criado com sucesso!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['championships'] }),
        queryClient.refetchQueries({ queryKey: ['championships'] }),
      ]);
      const id = res.data?.id;
      setTimeout(() => navigate(id ? `/championships/${id}` : '/championships'), 500);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao criar campeonato.'));
    },
  });

  return (
    <div>
      <AppPageHeader title="Novo Campeonato" description="Preencha os dados para criar sua competição." />
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}
      <FigmaPanel className="max-w-2xl">
        <form
          onSubmit={handleSubmit((d) => {
            setErrorMsg('');
            const formattedData = {
              ...d,
              groupCount: d.format === 'GROUPS_CUP' ? (d.groupCount ?? 4) : undefined,
              startDate: d.startDate ? new Date(d.startDate).toISOString() : undefined,
              endDate: d.endDate ? new Date(d.endDate).toISOString() : undefined,
            };
            mutation.mutate(formattedData);
          })}
          className="space-y-6"
        >
          <FigmaFormField label="Nome do campeonato" error={errors.name?.message}>
            <FigmaInput placeholder="Digite o nome do campeonato" {...register('name')} />
          </FigmaFormField>
          <FigmaFormField label="Temporada" error={errors.season?.message}>
            <FigmaInput placeholder="2026" {...register('season')} />
          </FigmaFormField>
          <FigmaFormField label="Formato" error={errors.format?.message}>
            <FigmaSelect {...register('format')}>
              <option value="LEAGUE">Liga (pontos corridos)</option>
              <option value="CUP">Copa (chaveamento)</option>
              <option value="GROUPS_CUP">Grupos + Mata-mata</option>
            </FigmaSelect>
          </FigmaFormField>
          {format === 'GROUPS_CUP' && (
            <FigmaFormField label="Número de grupos" error={errors.groupCount?.message}>
              <FigmaInput type="number" min={2} max={16} {...register('groupCount')} />
            </FigmaFormField>
          )}
          <div className="grid gap-6 sm:grid-cols-2">
            <FigmaFormField label="Data de início">
              <FigmaInput type="date" {...register('startDate')} />
            </FigmaFormField>
            <FigmaFormField label="Data de término">
              <FigmaInput type="date" {...register('endDate')} />
            </FigmaFormField>
          </div>
          <FigmaFormActions
            onCancel={() => navigate(-1)}
            submitLabel="Criar campeonato"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

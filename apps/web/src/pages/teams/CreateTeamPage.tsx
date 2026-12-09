import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { FormSection } from '@/components/FormSection';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { ImageUploadField } from '@/components/ImageUploadField';
import { getApiErrorMessage } from '@/utils/apiError';
import api from '@/api/client';
import { getAuthRole, getAuthUser, setAuthUser } from '@/utils/auth';

const schema = z.object({
  name: z.string().min(2, 'Nome obrigatório'),
  shortName: z.string().min(2, 'Sigla obrigatória').max(5),
  championshipId: z.string().uuid().optional().or(z.literal('')),
});

type FormData = z.infer<typeof schema>;

export default function CreateTeamPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const role = getAuthRole();
  const user = getAuthUser();
  const isTeamAccount = role === 'TEAM';
  const [shieldUrl, setShieldUrl] = useState<string | undefined>();
  const preselectedChampionship = searchParams.get('championshipId') || '';
  const locked = Boolean(preselectedChampionship);

  const { data: championships } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get('/championships').then((r) => r.data),
    enabled: !locked && !isTeamAccount,
  });

  const { data: championship } = useQuery({
    queryKey: ['championship', preselectedChampionship],
    queryFn: () => api.get(`/championships/${preselectedChampionship}`).then((r) => r.data),
    enabled: locked,
  });

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { championshipId: preselectedChampionship || '' },
  });

  const [saveError, setSaveError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState('');

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/teams', {
        name: data.name,
        shortName: data.shortName,
        shieldUrl,
        championshipId: data.championshipId || undefined,
      }),
    onSuccess: async (res, vars) => {
      setSaveError(null);
      setSuccessMsg('Time cadastrado com sucesso!');
      if (res.data?.accessToken) {
        localStorage.setItem('liga_certa_token', res.data.accessToken);
      }
      if (user && res.data?.id) {
        setAuthUser({ ...user, teamId: res.data.id });
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['teams'] }),
        queryClient.invalidateQueries({ queryKey: ['me-plan'] }),
        vars.championshipId
          ? queryClient.invalidateQueries({ queryKey: ['teams', vars.championshipId] })
          : Promise.resolve(),
      ]);
      const next = isTeamAccount
        ? `/teams/${res.data.id}`
        : vars.championshipId
          ? `/championships/${vars.championshipId}`
          : `/teams/${res.data.id}`;
      setTimeout(() => navigate(next), 500);
    },
    onError: (err) => {
      setSuccessMsg('');
      setSaveError(getApiErrorMessage(err, 'Não foi possível salvar o time.'));
    },
  });

  return (
    <div className="mx-auto max-w-2xl">
      <Breadcrumbs
        items={
          locked
            ? [
                { label: 'Campeonatos', to: '/championships' },
                { label: championship?.name || 'Torneio', to: `/championships/${preselectedChampionship}` },
                { label: 'Cadastrar equipe' },
              ]
            : [
                { label: 'Início', to: '/dashboard' },
                { label: isTeamAccount ? 'Criar meu time' : 'Cadastrar equipe' },
              ]
        }
      />
      {locked && (
        <Link
          to={`/championships/${preselectedChampionship}`}
          className="mb-3 inline-block font-display text-sm text-liga-blue hover:underline"
        >
          ← Voltar ao torneio
        </Link>
      )}
      <AppPageHeader
        title={isTeamAccount ? 'Criar meu time' : 'Nova equipe'}
        description="Cadastro em seções claras. Você pode completar o elenco depois."
      />
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {saveError && <FigmaErrorBanner message={saveError} />}

      <form
        onSubmit={handleSubmit((d) => {
          setSaveError(null);
          mutation.mutate(d);
        })}
        className="space-y-5"
      >
        <FormSection title="1. Identificação" description="Nome e sigla que aparecem em tabelas e súmulas.">
          <FigmaFormField label="Nome da equipe" error={errors.name?.message}>
            <FigmaInput placeholder="Ex.: Águias FC" {...register('name')} />
          </FigmaFormField>
          <FigmaFormField label="Sigla" error={errors.shortName?.message}>
            <FigmaInput placeholder="AGU" maxLength={5} {...register('shortName')} />
          </FigmaFormField>
        </FormSection>

        {!isTeamAccount && (
          <FormSection title="2. Competição" description="Vincule agora ou depois.">
            {locked ? (
              <>
                <input type="hidden" {...register('championshipId')} />
                <FigmaFormField label="Campeonato">
                  <FigmaInput value={championship?.name || '…'} disabled readOnly />
                </FigmaFormField>
              </>
            ) : (
              <FigmaFormField label="Campeonato (opcional)" error={errors.championshipId?.message}>
                <FigmaSelect {...register('championshipId')}>
                  <option value="">Sem campeonato por enquanto</option>
                  {championships?.map((c: { id: string; name: string }) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </FigmaSelect>
              </FigmaFormField>
            )}
          </FormSection>
        )}

        <FormSection title={isTeamAccount ? '2. Logo' : '3. Logo'} description="Pré-visualização imediata.">
          <ImageUploadField
            label="Escudo / logo"
            folder="teams"
            value={shieldUrl}
            onChange={(url) => setShieldUrl(url || undefined)}
          />
        </FormSection>

        <FigmaFormActions
          onCancel={() =>
            navigate(
              isTeamAccount
                ? '/dashboard'
                : locked
                  ? `/championships/${preselectedChampionship}`
                  : '/teams',
            )
          }
          submitLabel="Salvar equipe"
          loading={mutation.isPending}
        />
      </form>
    </div>
  );
}

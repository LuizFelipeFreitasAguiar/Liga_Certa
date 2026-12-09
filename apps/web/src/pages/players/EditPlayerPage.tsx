import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import { BackLink } from '@/components/BackLink';
import { ImageUploadField } from '@/components/ImageUploadField';
import { LoadingState } from '@/design-system/components';
import { getApiErrorMessage } from '@/utils/apiError';
import { brToIso, isoToBr, maskBrDateInput, ageOnReference } from '@/utils/dates';
import api from '@/api/client';
import { getAuthUser } from '@/utils/auth';
import type { Championship, Player } from '@/types';

const schema = z
  .object({
    name: z.string().min(2),
    number: z.coerce.number().int().min(0).max(99),
    position: z.string().min(2),
    birthDateBr: z.string().min(8, 'Data de nascimento obrigatória'),
    documentType: z.enum(['CPF', 'RG']),
    documentNumber: z.string().min(5, 'Informe CPF ou RG'),
    guardianName: z.string().min(2, 'Nome do responsável obrigatório'),
    guardianCpf: z.string().min(11, 'CPF do responsável obrigatório'),
    guardianPhone: z.string().min(8, 'Telefone obrigatório'),
    guardianEmail: z.string().email('E-mail inválido').optional().or(z.literal('')),
    photoUrl: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!brToIso(data.birthDateBr)) {
      ctx.addIssue({ code: 'custom', path: ['birthDateBr'], message: 'Use DD/MM/AAAA válido' });
    }
  });

type FormData = z.infer<typeof schema>;

export default function EditPlayerPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const fallbackTeamId = searchParams.get('teamId') || user?.teamId || '';
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { data: players, isLoading, isError } = useQuery({
    queryKey: ['players', fallbackTeamId || 'self'],
    queryFn: () =>
      api
        .get<Player[]>('/players', fallbackTeamId ? { params: { teamId: fallbackTeamId } } : undefined)
        .then((r) => r.data),
  });

  const data = players?.find((p) => p.id === id);
  const teamId = data?.teamId || fallbackTeamId;

  const { data: team } = useQuery({
    queryKey: ['team', teamId],
    queryFn: () => api.get(`/teams/${teamId}`).then((r) => r.data),
    enabled: !!teamId,
  });

  const championshipId = (data as Player & { championshipId?: string })?.championshipId || team?.championshipId;
  const { data: championship } = useQuery({
    queryKey: ['championship', championshipId],
    queryFn: () => api.get<Championship>(`/championships/${championshipId}`).then((r) => r.data),
    enabled: !!championshipId,
  });

  const {
    register,
    handleSubmit,
    control,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (!data) return;
    reset({
      name: data.name,
      number: data.number,
      position: data.position,
      birthDateBr: isoToBr(data.birthDate),
      documentType: data.documentType || 'CPF',
      documentNumber: data.documentNumber || '',
      guardianName: data.guardianName || '',
      guardianCpf: (data as Player & { guardianCpf?: string }).guardianCpf || '',
      guardianPhone: (data as Player & { guardianPhone?: string }).guardianPhone || '',
      guardianEmail: (data as Player & { guardianEmail?: string }).guardianEmail || '',
      photoUrl: data.photoUrl || '',
    });
  }, [data, reset]);

  const birthDateBr = watch('birthDateBr');
  const photoUrl = watch('photoUrl');
  const refDate = useMemo(() => {
    const raw = championship?.ageReferenceDate || championship?.startDate;
    return raw ? String(raw).slice(0, 10) : new Date().toISOString().slice(0, 10);
  }, [championship]);
  const agePreview = useMemo(() => {
    const iso = brToIso(birthDateBr || '');
    return iso ? ageOnReference(iso, refDate) : null;
  }, [birthDateBr, refDate]);

  const mutation = useMutation({
    mutationFn: (form: FormData) =>
      api.patch(`/players/${id}`, {
        name: form.name,
        number: form.number,
        position: form.position,
        birthDate: brToIso(form.birthDateBr),
        documentType: form.documentType,
        documentNumber: form.documentNumber,
        guardianName: form.guardianName,
        guardianCpf: form.guardianCpf,
        guardianPhone: form.guardianPhone,
        guardianEmail: form.guardianEmail || undefined,
        photoUrl: form.photoUrl || undefined,
      }),
    onSuccess: async () => {
      setSuccessMsg('Atleta atualizado.');
      setErrorMsg('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['players'] }),
        teamId ? queryClient.invalidateQueries({ queryKey: ['team', teamId] }) : Promise.resolve(),
        teamId ? queryClient.refetchQueries({ queryKey: ['team', teamId] }) : Promise.resolve(),
      ]);
      setTimeout(() => navigate(teamId ? `/teams/${teamId}` : '/players'), 400);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao salvar atleta.'));
    },
  });

  if (isLoading) return <LoadingState message="Carregando..." />;
  if (isError || !data) return <FigmaErrorBanner message="Erro ao carregar atleta." />;

  return (
    <div>
      {teamId && <BackLink to={`/teams/${teamId}`} label={`Voltar ao elenco${team?.name ? ` · ${team.name}` : ''}`} />}
      <AppPageHeader title="Editar atleta" description="Atualize identificação, foto e dados do responsável." />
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
          <ImageUploadField
            label="Foto do atleta"
            folder="athletes"
            value={photoUrl}
            onChange={(url) => setValue('photoUrl', url || '', { shouldDirty: true })}
          />

          <FigmaFormField label="Nome" error={errors.name?.message}>
            <FigmaInput {...register('name')} />
          </FigmaFormField>
          <div className="grid gap-6 sm:grid-cols-2">
            <FigmaFormField label="Número" error={errors.number?.message}>
              <FigmaInput type="number" {...register('number')} />
            </FigmaFormField>
            <FigmaFormField label="Posição" error={errors.position?.message}>
              <FigmaInput {...register('position')} />
            </FigmaFormField>
          </div>

          <Controller
            name="birthDateBr"
            control={control}
            render={({ field }) => (
              <FigmaFormField label="Data de nascimento (DD/MM/AAAA)" error={errors.birthDateBr?.message}>
                <FigmaInput
                  placeholder="08/12/2012"
                  value={field.value}
                  onChange={(e) => field.onChange(maskBrDateInput(e.target.value))}
                  onBlur={field.onBlur}
                />
                {agePreview != null && (
                  <p className="mt-1 font-display text-xs text-white/50">
                    Idade na referência ({isoToBr(refDate)}): {agePreview} anos
                  </p>
                )}
              </FigmaFormField>
            )}
          />

          <div className="grid gap-6 sm:grid-cols-2">
            <FigmaFormField label="Tipo de documento" error={errors.documentType?.message}>
              <FigmaSelect {...register('documentType')}>
                <option value="CPF">CPF</option>
                <option value="RG">RG</option>
              </FigmaSelect>
            </FigmaFormField>
            <FigmaFormField label="Número do documento" error={errors.documentNumber?.message}>
              <FigmaInput {...register('documentNumber')} />
            </FigmaFormField>
          </div>

          <div className="border-t border-white/10 pt-4">
            <h3 className="mb-4 font-display text-lg font-semibold text-white">Responsável legal</h3>
            <div className="space-y-6">
              <FigmaFormField label="Nome do responsável" error={errors.guardianName?.message}>
                <FigmaInput {...register('guardianName')} />
              </FigmaFormField>
              <div className="grid gap-6 sm:grid-cols-2">
                <FigmaFormField label="CPF do responsável" error={errors.guardianCpf?.message}>
                  <FigmaInput {...register('guardianCpf')} />
                </FigmaFormField>
                <FigmaFormField label="Telefone" error={errors.guardianPhone?.message}>
                  <FigmaInput {...register('guardianPhone')} />
                </FigmaFormField>
              </div>
              <FigmaFormField label="E-mail (opcional)" error={errors.guardianEmail?.message}>
                <FigmaInput type="email" {...register('guardianEmail')} />
              </FigmaFormField>
            </div>
          </div>

          {(data.registrationNumber || data.qrToken) && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-white/70">
              {data.registrationNumber && <p>Nº inscrição: {data.registrationNumber}</p>}
              {data.qrToken && (
                <a className="mt-1 inline-block text-liga-blue underline" href={`/comprovante/${data.qrToken}`} target="_blank" rel="noreferrer">
                  Abrir comprovante
                </a>
              )}
            </div>
          )}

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

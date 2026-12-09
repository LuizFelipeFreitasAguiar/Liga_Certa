import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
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
import { getApiErrorMessage } from '@/utils/apiError';
import { brToIso, isoToBr, maskBrDateInput, ageOnReference } from '@/utils/dates';
import api from '@/api/client';
import { getAuthUser } from '@/utils/auth';
import type { Championship } from '@/types';

const schema = z
  .object({
    name: z.string().min(2, 'Nome obrigatório'),
    number: z.coerce.number().int().min(0).max(99),
    position: z.string().min(2, 'Posição obrigatória'),
    teamId: z.string().uuid('Time obrigatório'),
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

export default function CreatePlayerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const teamId = searchParams.get('teamId') || user?.teamId || '';

  const { data: team } = useQuery({
    queryKey: ['team', teamId],
    queryFn: () => api.get(`/teams/${teamId}`).then((r) => r.data),
    enabled: !!teamId,
  });

  const championshipId = team?.championshipId as string | undefined;
  const { data: championship } = useQuery({
    queryKey: ['championship', championshipId],
    queryFn: () => api.get<Championship>(`/championships/${championshipId}`).then((r) => r.data),
    enabled: !!championshipId,
  });

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      teamId,
      number: 0,
      position: 'ATLETA',
      documentType: 'CPF',
      birthDateBr: '',
      photoUrl: '',
      guardianEmail: '',
    },
  });

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const birthDateBr = watch('birthDateBr');
  const photoUrl = watch('photoUrl');

  const refDate = useMemo(() => {
    const raw = championship?.ageReferenceDate || championship?.startDate;
    return raw ? String(raw).slice(0, 10) : new Date().toISOString().slice(0, 10);
  }, [championship]);

  const agePreview = useMemo(() => {
    const iso = brToIso(birthDateBr);
    return iso ? ageOnReference(iso, refDate) : null;
  }, [birthDateBr, refDate]);

  const mutation = useMutation({
    mutationFn: (data: FormData) =>
      api.post('/players', {
        name: data.name,
        number: data.number,
        position: data.position,
        teamId: data.teamId,
        birthDate: brToIso(data.birthDateBr),
        documentType: data.documentType,
        documentNumber: data.documentNumber,
        guardianName: data.guardianName,
        guardianCpf: data.guardianCpf,
        guardianPhone: data.guardianPhone,
        guardianEmail: data.guardianEmail || undefined,
        photoUrl: data.photoUrl || undefined,
      }),
    onSuccess: async (_res, vars) => {
      setErrorMsg('');
      setSuccessMsg('Atleta cadastrado com sucesso!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['players'] }),
        queryClient.invalidateQueries({ queryKey: ['team', vars.teamId] }),
        queryClient.refetchQueries({ queryKey: ['team', vars.teamId] }),
      ]);
      setTimeout(() => navigate(`/teams/${vars.teamId}`), 500);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao cadastrar atleta.'));
    },
  });

  if (!teamId) {
    return (
      <div>
        <BackLink to="/meu-time" label="Voltar ao meu time" />
        <AppPageHeader title="Novo atleta" />
        <FigmaErrorBanner message="Abra o time e cadastre o atleta pelo elenco." />
      </div>
    );
  }

  return (
    <div>
      <BackLink to={`/teams/${teamId}`} label={`Voltar ao elenco${team?.name ? ` · ${team.name}` : ''}`} />
      <AppPageHeader
        title="Novo atleta"
        description={`Cadastro vinculado ao time ${team?.name || ''}. Informe identificação e responsável para prestação de contas.`}
      />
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

          <ImageUploadField
            label="Foto do atleta"
            folder="athletes"
            value={photoUrl}
            onChange={(url) => setValue('photoUrl', url || '', { shouldDirty: true })}
            hint="Preferencialmente WebP · até 3 MB"
          />

          <FigmaFormField label="Nome completo" error={errors.name?.message}>
            <FigmaInput placeholder="Nome completo" {...register('name')} />
          </FigmaFormField>

          <div className="grid gap-6 sm:grid-cols-2">
            <FigmaFormField label="Número da camisa" error={errors.number?.message}>
              <FigmaInput type="number" min={0} max={99} placeholder="10" {...register('number')} />
            </FigmaFormField>
            <FigmaFormField label="Posição" error={errors.position?.message}>
              <FigmaInput placeholder="Ex: Atacante, Goleiro" {...register('position')} />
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
                    {championship ? ` · faixa ${championship.ageMin ?? 9}–${championship.ageMax ?? 15}` : ''}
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
              <FigmaInput placeholder="Somente números" {...register('documentNumber')} />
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
                  <FigmaInput inputMode="numeric" {...register('guardianCpf')} />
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

          <FigmaFormActions
            onCancel={() => navigate(`/teams/${teamId}`)}
            submitLabel="Salvar atleta"
            loading={mutation.isPending}
          />
        </form>
      </FigmaPanel>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { BackLink } from '@/components/BackLink';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FormSection } from '@/components/FormSection';
import { ImageUploadField } from '@/components/ImageUploadField';
import { WizardSteps } from '@/components/WizardSteps';
import { getApiErrorMessage } from '@/utils/apiError';
import { brToIso, isoToBr, maskBrDateInput, ageOnReference } from '@/utils/dates';
import { digitsOnly, maskCpf, maskPhoneBr } from '@/utils/masks';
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

const STEPS = [
  { id: 'personal', label: 'Dados' },
  { id: 'document', label: 'Documento' },
  { id: 'photo', label: 'Foto' },
  { id: 'guardian', label: 'Responsável' },
  { id: 'confirm', label: 'Confirmar' },
];

export default function CreatePlayerPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = getAuthUser();
  const teamId = searchParams.get('teamId') || user?.teamId || '';
  const [step, setStep] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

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
    trigger,
    getValues,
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

  const birthDateBr = watch('birthDateBr');
  const photoUrl = watch('photoUrl');
  const values = watch();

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
        documentNumber: digitsOnly(data.documentNumber) || data.documentNumber,
        guardianName: data.guardianName,
        guardianCpf: digitsOnly(data.guardianCpf),
        guardianPhone: digitsOnly(data.guardianPhone),
        guardianEmail: data.guardianEmail || undefined,
        photoUrl: data.photoUrl || undefined,
      }),
    onSuccess: async (_res, vars) => {
      setErrorMsg('');
      setSuccessMsg('Atleta cadastrado com sucesso!');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['players'] }),
        queryClient.invalidateQueries({ queryKey: ['team', vars.teamId] }),
      ]);
      setTimeout(() => navigate(`/teams/${vars.teamId}`), 500);
    },
    onError: (err) => {
      setSuccessMsg('');
      setErrorMsg(getApiErrorMessage(err, 'Falha ao cadastrar atleta.'));
    },
  });

  const goNext = async () => {
    setErrorMsg('');
    const id = STEPS[step]?.id;
    let fields: (keyof FormData)[] = [];
    if (id === 'personal') fields = ['name', 'number', 'position', 'birthDateBr'];
    if (id === 'document') fields = ['documentType', 'documentNumber'];
    if (id === 'guardian') fields = ['guardianName', 'guardianCpf', 'guardianPhone', 'guardianEmail'];
    if (fields.length) {
      const ok = await trigger(fields);
      if (!ok) return;
    }
    if (id === 'confirm') {
      handleSubmit((d) => mutation.mutate(d))();
      return;
    }
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
  };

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
    <div className="mx-auto max-w-2xl">
      <Breadcrumbs
        items={[
          { label: 'Meu time', to: `/teams/${teamId}` },
          { label: 'Cadastrar atleta' },
        ]}
      />
      <BackLink to={`/teams/${teamId}`} label={`Voltar ao elenco${team?.name ? ` · ${team.name}` : ''}`} />
      <AppPageHeader
        title="Novo atleta"
        description="Cadastro em etapas. Avance só com o necessário de cada etapa."
      />
      <WizardSteps steps={STEPS} current={step} onStepClick={setStep} />
      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {errorMsg && <FigmaErrorBanner message={errorMsg} />}

      <input type="hidden" {...register('teamId')} />

      {STEPS[step]?.id === 'personal' && (
        <FormSection title="Dados pessoais" description={`Equipe: ${team?.name || '—'}`}>
          <FigmaFormField label="Nome completo" error={errors.name?.message}>
            <FigmaInput placeholder="Nome completo" {...register('name')} />
          </FigmaFormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Número da camisa" error={errors.number?.message}>
              <FigmaInput type="number" min={0} max={99} {...register('number')} />
            </FigmaFormField>
            <FigmaFormField label="Posição" error={errors.position?.message}>
              <FigmaInput placeholder="Atacante, Goleiro…" {...register('position')} />
            </FigmaFormField>
          </div>
          <Controller
            name="birthDateBr"
            control={control}
            render={({ field }) => (
              <FigmaFormField label="Nascimento (DD/MM/AAAA)" error={errors.birthDateBr?.message}>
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
        </FormSection>
      )}

      {STEPS[step]?.id === 'document' && (
        <FormSection title="Documento de identificação">
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Tipo" error={errors.documentType?.message}>
              <FigmaSelect {...register('documentType')}>
                <option value="CPF">CPF</option>
                <option value="RG">RG</option>
              </FigmaSelect>
            </FigmaFormField>
            <FigmaFormField label="Número" error={errors.documentNumber?.message}>
              <Controller
                name="documentNumber"
                control={control}
                render={({ field }) => (
                  <FigmaInput
                    value={field.value}
                    onChange={(e) =>
                      field.onChange(
                        getValues('documentType') === 'CPF' ? maskCpf(e.target.value) : e.target.value,
                      )
                    }
                  />
                )}
              />
            </FigmaFormField>
          </div>
        </FormSection>
      )}

      {STEPS[step]?.id === 'photo' && (
        <FormSection title="Foto do atleta" description="Opcional nesta etapa — pode completar depois se a regra permitir.">
          <ImageUploadField
            label="Foto"
            folder="athletes"
            value={photoUrl}
            onChange={(url) => setValue('photoUrl', url || '', { shouldDirty: true })}
          />
        </FormSection>
      )}

      {STEPS[step]?.id === 'guardian' && (
        <FormSection title="Responsável legal">
          <FigmaFormField label="Nome" error={errors.guardianName?.message}>
            <FigmaInput {...register('guardianName')} />
          </FigmaFormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="CPF" error={errors.guardianCpf?.message}>
              <Controller
                name="guardianCpf"
                control={control}
                render={({ field }) => (
                  <FigmaInput
                    inputMode="numeric"
                    value={field.value}
                    onChange={(e) => field.onChange(maskCpf(e.target.value))}
                  />
                )}
              />
            </FigmaFormField>
            <FigmaFormField label="Telefone" error={errors.guardianPhone?.message}>
              <Controller
                name="guardianPhone"
                control={control}
                render={({ field }) => (
                  <FigmaInput
                    inputMode="tel"
                    value={field.value}
                    onChange={(e) => field.onChange(maskPhoneBr(e.target.value))}
                  />
                )}
              />
            </FigmaFormField>
          </div>
          <FigmaFormField label="E-mail (opcional)" error={errors.guardianEmail?.message}>
            <FigmaInput type="email" {...register('guardianEmail')} />
          </FigmaFormField>
        </FormSection>
      )}

      {STEPS[step]?.id === 'confirm' && (
        <FormSection title="Confirmação">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase text-white/45">Nome</dt>
              <dd className="text-white">{values.name || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-white/45">Nascimento</dt>
              <dd className="text-white">{values.birthDateBr || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-white/45">Documento</dt>
              <dd className="text-white">
                {values.documentType} {values.documentNumber || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-white/45">Responsável</dt>
              <dd className="text-white">{values.guardianName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase text-white/45">Equipe</dt>
              <dd className="text-white">{team?.name || '—'}</dd>
            </div>
          </dl>
          {photoUrl && <img src={photoUrl} alt="" className="mt-3 h-20 w-20 rounded-xl object-cover" />}
        </FormSection>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => (step === 0 ? navigate(`/teams/${teamId}`) : setStep((s) => s - 1))}
          className="rounded-xl border border-white/20 px-5 py-3 font-display text-sm text-white hover:bg-white/10"
        >
          {step === 0 ? 'Cancelar' : 'Voltar'}
        </button>
        <button
          type="button"
          onClick={() => void goNext()}
          disabled={mutation.isPending}
          className="rounded-xl bg-liga-blue px-5 py-3 font-display text-sm font-semibold text-white disabled:opacity-60"
        >
          {STEPS[step]?.id === 'confirm'
            ? mutation.isPending
              ? 'Salvando…'
              : 'Salvar atleta'
            : 'Continuar'}
        </button>
      </div>
    </div>
  );
}

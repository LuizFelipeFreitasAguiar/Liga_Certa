import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaTable,
  FigmaTableHead,
  FigmaTableBody,
  FigmaTableRow,
  FigmaTableCell,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import { FREE_TEAM_QUOTA, PLAN_OPTIONS } from '@/utils/contact';
import api from '@/api/client';

const PAID_PRESETS = PLAN_OPTIONS.filter((p) => !p.free).map((p) => ({
  id: p.id,
  name: p.name,
  maxTeams: Number((p.teams.match(/\d+/) || ['16'])[0]),
  planDays: 60,
  totalLabel: p.totalLabel,
}));

type OrgRow = {
  id: string;
  name: string;
  email: string;
  maxTeams: number;
  effectiveMaxTeams: number;
  usedTeams: number;
  planExpiresAt: string | null;
  planActive: boolean;
};

export default function AdminPlansPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [maxTeams, setMaxTeams] = useState(String(32));
  const [planDays, setPlanDays] = useState('60');
  const [presetName, setPresetName] = useState('Liga');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-organizations'],
    queryFn: () => api.get<OrgRow[]>('/admin/organizations').then((r) => r.data),
  });

  const unlock = useMutation({
    mutationFn: () =>
      api.post('/admin/organizations/unlock', {
        email: email.trim(),
        maxTeams: Number(maxTeams),
        planDays: Number(planDays),
      }),
    onSuccess: async (res) => {
      setErr('');
      setMsg(res.data?.message || 'Plano liberado.');
      setEmail('');
      await queryClient.invalidateQueries({ queryKey: ['admin-organizations'] });
      await queryClient.refetchQueries({ queryKey: ['admin-organizations'] });
    },
    onError: (e: { response?: { data?: { message?: string } } }) => {
      setMsg('');
      setErr(e.response?.data?.message || 'Falha ao liberar plano.');
    },
  });

  if (isLoading) return <LoadingState message="Carregando organizações..." />;

  return (
    <div>
      <AppPageHeader
        title="Liberar planos"
        description={`Após o contato no WhatsApp/e-mail, libere a cota de times no e-mail da organização. Grátis = ${FREE_TEAM_QUOTA} times.`}
      />

      {err && <div className="mb-4"><FigmaErrorBanner message={err} /></div>}
      {msg && (
        <FigmaPanel className="mb-4 border border-liga-blue/30">
          <p className="font-display text-liga-blue">{msg}</p>
        </FigmaPanel>
      )}

      <FigmaPanel className="mb-8 max-w-2xl">
        <h2 className="font-display text-xl font-semibold text-white">Liberar por e-mail</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            unlock.mutate();
          }}
        >
          <FigmaFormField label="E-mail da organização">
            <FigmaInput
              type="email"
              placeholder="org@email.com"
              value={email}
              onChange={(ev) => setEmail(ev.target.value)}
              required
            />
          </FigmaFormField>
          <div>
            <p className="mb-2 font-display text-sm text-white/60">Atalhos de plano</p>
            <div className="flex flex-wrap gap-2">
              {PAID_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setMaxTeams(String(p.maxTeams));
                    setPlanDays(String(p.planDays));
                    setPresetName(p.name);
                  }}
                  className={`rounded-xl border px-3 py-2 font-display text-sm ${
                    presetName === p.name
                      ? 'border-liga-blue bg-liga-blue/20 text-liga-blue'
                      : 'border-white/20 text-white hover:bg-white/10'
                  }`}
                >
                  {p.name} · {p.maxTeams} times
                  {p.totalLabel ? ` · ${p.totalLabel}` : ''}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Quantidade de times">
              <FigmaInput
                type="number"
                min={FREE_TEAM_QUOTA}
                value={maxTeams}
                onChange={(ev) => setMaxTeams(ev.target.value)}
                required
              />
            </FigmaFormField>
            <FigmaFormField label="Validade (dias)">
              <FigmaInput
                type="number"
                min={1}
                value={planDays}
                onChange={(ev) => setPlanDays(ev.target.value)}
                required
              />
            </FigmaFormField>
          </div>
          <FigmaFormActions
            onCancel={() => {
              setEmail('');
              setMaxTeams('32');
              setPlanDays('60');
              setPresetName('Liga');
            }}
            submitLabel="Liberar acesso"
            loading={unlock.isPending}
          />
        </form>
      </FigmaPanel>

      {isError && <FigmaErrorBanner message="Erro ao listar organizações." />}

      <h2 className="mb-4 font-display text-xl font-semibold text-white">Organizações cadastradas</h2>
      {!data?.length ? (
        <FigmaPanel>
          <p className="font-display text-white/60">Nenhuma organização ainda.</p>
        </FigmaPanel>
      ) : (
        <FigmaTable>
          <FigmaTableHead>
            <FigmaTableCell header>Organização</FigmaTableCell>
            <FigmaTableCell header>E-mail</FigmaTableCell>
            <FigmaTableCell header className="text-center">Uso</FigmaTableCell>
            <FigmaTableCell header>Plano</FigmaTableCell>
            <FigmaTableCell header className="text-right">Ação</FigmaTableCell>
          </FigmaTableHead>
          <FigmaTableBody>
            {data.map((o) => (
              <FigmaTableRow key={o.id}>
                <FigmaTableCell className="font-semibold">{o.name}</FigmaTableCell>
                <FigmaTableCell>{o.email}</FigmaTableCell>
                <FigmaTableCell className="text-center">
                  {o.usedTeams}/{o.effectiveMaxTeams}
                </FigmaTableCell>
                <FigmaTableCell>
                  {o.planActive ? (
                    <span className="text-liga-blue">
                      Ativo até {o.planExpiresAt ? new Date(o.planExpiresAt).toLocaleDateString('pt-BR') : '—'}
                    </span>
                  ) : (
                    <span className="text-white/50">Grátis ({FREE_TEAM_QUOTA})</span>
                  )}
                </FigmaTableCell>
                <FigmaTableCell className="text-right">
                  <button
                    type="button"
                    className="font-display text-sm text-liga-blue hover:underline"
                    onClick={() => {
                      setEmail(o.email);
                      setMaxTeams(String(Math.max(o.maxTeams, 360)));
                      setPlanDays('60');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Liberar
                  </button>
                </FigmaTableCell>
              </FigmaTableRow>
            ))}
          </FigmaTableBody>
        </FigmaTable>
      )}
    </div>
  );
}

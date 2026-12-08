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

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: 'ORGANIZER' | 'TEAM';
  mustChangePassword: boolean;
};

export default function AdminPlansPage() {
  const queryClient = useQueryClient();
  const [email, setEmail] = useState('');
  const [maxTeams, setMaxTeams] = useState(String(32));
  const [planDays, setPlanDays] = useState('60');
  const [presetName, setPresetName] = useState('Liga');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tempPassword, setTempPassword] = useState<{ email: string; password: string; note: string } | null>(null);
  const [resetEmail, setResetEmail] = useState('');
  const [resettingId, setResettingId] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['admin-organizations'],
    queryFn: () => api.get<OrgRow[]>('/admin/organizations').then((r) => r.data),
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => api.get<UserRow[]>('/admin/users').then((r) => r.data),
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
      if (res.data?.temporaryPassword) {
        setTempPassword({
          email: String(res.data.email || email),
          password: String(res.data.temporaryPassword),
          note: 'Envie esta senha temporária à organização. Ela será obrigada a trocar no primeiro login.',
        });
      }
      setEmail('');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-organizations'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
        queryClient.refetchQueries({ queryKey: ['admin-organizations'] }),
      ]);
    },
    onError: (e: { response?: { data?: { message?: string } } }) => {
      setMsg('');
      setTempPassword(null);
      setErr(e.response?.data?.message || 'Falha ao liberar plano.');
    },
  });

  const resetPassword = useMutation({
    mutationFn: (payload: { email?: string; userId?: string }) =>
      api.post('/admin/users/reset-password', payload),
    onSuccess: async (res) => {
      setErr('');
      setMsg(res.data?.message || 'Senha resetada.');
      setResettingId(null);
      if (res.data?.temporaryPassword) {
        setTempPassword({
          email: String(res.data.email),
          password: String(res.data.temporaryPassword),
          note: `Senha temporária para ${res.data.role === 'TEAM' ? 'time' : 'organização'}. Troca obrigatória no próximo login.`,
        });
      }
      setResetEmail('');
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (e: { response?: { data?: { message?: string } } }) => {
      setResettingId(null);
      setMsg('');
      setErr(e.response?.data?.message || 'Falha ao resetar senha.');
    },
  });

  if (isLoading) return <LoadingState message="Carregando organizações..." />;

  const orgs = (users || []).filter((u) => u.role === 'ORGANIZER');
  const teams = (users || []).filter((u) => u.role === 'TEAM');

  return (
    <div>
      <AppPageHeader
        title="Liberar planos e senhas"
        description={`Libere a cota da organização (gera senha temporária) e resete senhas de organizações e times. Grátis = ${FREE_TEAM_QUOTA} times.`}
      />

      {err && <div className="mb-4"><FigmaErrorBanner message={err} /></div>}
      {msg && (
        <FigmaPanel className="mb-4 border border-liga-blue/30">
          <p className="font-display text-liga-blue">{msg}</p>
        </FigmaPanel>
      )}
      {tempPassword && (
        <FigmaPanel className="mb-6 border border-amber-400/40 bg-amber-500/10">
          <p className="font-display text-sm text-amber-200">{tempPassword.note}</p>
          <p className="mt-3 font-display text-white">
            E-mail: <span className="font-semibold">{tempPassword.email}</span>
          </p>
          <p className="mt-2 font-display text-white">
            Senha temporária:{' '}
            <code className="rounded-lg bg-black/40 px-3 py-1 font-mono text-lg text-liga-blue">
              {tempPassword.password}
            </code>
          </p>
          <button
            type="button"
            className="mt-4 font-display text-sm text-liga-blue hover:underline"
            onClick={() => navigator.clipboard.writeText(tempPassword.password)}
          >
            Copiar senha
          </button>
        </FigmaPanel>
      )}

      <FigmaPanel className="mb-8 max-w-2xl">
        <h2 className="font-display text-xl font-semibold text-white">Liberar plano por e-mail</h2>
        <p className="mt-1 font-display text-sm text-white/60">
          Ao liberar, uma senha temporária é gerada e o usuário deve trocá-la no primeiro login.
        </p>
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

      <FigmaPanel className="mb-8 max-w-2xl">
        <h2 className="font-display text-xl font-semibold text-white">Resetar senha (org ou time)</h2>
        <form
          className="mt-4 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            resetPassword.mutate({ email: resetEmail.trim() });
          }}
        >
          <FigmaFormField label="E-mail da conta">
            <FigmaInput
              type="email"
              placeholder="conta@email.com"
              value={resetEmail}
              onChange={(ev) => setResetEmail(ev.target.value)}
              required
            />
          </FigmaFormField>
          <FigmaFormActions
            onCancel={() => setResetEmail('')}
            submitLabel="Gerar senha temporária"
            loading={resetPassword.isPending && !resettingId}
          />
        </form>
      </FigmaPanel>

      {isError && <FigmaErrorBanner message="Erro ao listar organizações." />}

      <h2 className="mb-4 font-display text-xl font-semibold text-white">Organizações e cota</h2>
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
            <FigmaTableCell header className="text-right">Ações</FigmaTableCell>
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
                  <div className="flex flex-wrap justify-end gap-3">
                    <button
                      type="button"
                      className="font-display text-sm text-liga-blue hover:underline"
                      onClick={() => {
                        setEmail(o.email);
                        setMaxTeams(String(Math.max(o.maxTeams, 32)));
                        setPlanDays('60');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                    >
                      Liberar
                    </button>
                    <button
                      type="button"
                      className="font-display text-sm text-amber-300 hover:underline disabled:opacity-50"
                      disabled={resettingId === o.id}
                      onClick={() => {
                        if (!confirm(`Resetar senha de ${o.email}?`)) return;
                        setResettingId(o.id);
                        resetPassword.mutate({ userId: o.id });
                      }}
                    >
                      {resettingId === o.id ? '…' : 'Reset senha'}
                    </button>
                  </div>
                </FigmaTableCell>
              </FigmaTableRow>
            ))}
          </FigmaTableBody>
        </FigmaTable>
      )}

      <h2 className="mb-4 mt-10 font-display text-xl font-semibold text-white">Contas de time</h2>
      {!teams.length ? (
        <FigmaPanel>
          <p className="font-display text-white/60">Nenhuma conta de time.</p>
        </FigmaPanel>
      ) : (
        <FigmaTable>
          <FigmaTableHead>
            <FigmaTableCell header>Nome</FigmaTableCell>
            <FigmaTableCell header>E-mail</FigmaTableCell>
            <FigmaTableCell header>Status senha</FigmaTableCell>
            <FigmaTableCell header className="text-right">Ação</FigmaTableCell>
          </FigmaTableHead>
          <FigmaTableBody>
            {teams.map((t) => (
              <FigmaTableRow key={t.id}>
                <FigmaTableCell className="font-semibold">{t.name}</FigmaTableCell>
                <FigmaTableCell>{t.email}</FigmaTableCell>
                <FigmaTableCell>
                  {t.mustChangePassword ? (
                    <span className="text-amber-300">Troca pendente</span>
                  ) : (
                    <span className="text-white/50">Ok</span>
                  )}
                </FigmaTableCell>
                <FigmaTableCell className="text-right">
                  <button
                    type="button"
                    className="font-display text-sm text-amber-300 hover:underline disabled:opacity-50"
                    disabled={resettingId === t.id}
                    onClick={() => {
                      if (!confirm(`Resetar senha de ${t.email}?`)) return;
                      setResettingId(t.id);
                      resetPassword.mutate({ userId: t.id });
                    }}
                  >
                    {resettingId === t.id ? '…' : 'Reset senha'}
                  </button>
                </FigmaTableCell>
              </FigmaTableRow>
            ))}
          </FigmaTableBody>
        </FigmaTable>
      )}

      {orgs.some((o) => o.mustChangePassword) && (
        <p className="mt-4 font-display text-sm text-white/50">
          Organizações com troca pendente: {orgs.filter((o) => o.mustChangePassword).map((o) => o.email).join(', ')}
        </p>
      )}
    </div>
  );
}

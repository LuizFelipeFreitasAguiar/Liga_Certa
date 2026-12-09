import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Trophy, Users, Calendar, ArrowRight, KeyRound, Shield, MessageCircle, Activity } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel, FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { FormSection } from '@/components/FormSection';
import { Skeleton } from '@/design-system/components';
import { getAuthRole, getAuthUser } from '@/utils/auth';
import { ROLE_LABELS, isOrgRole } from '@/utils/labels';
import { CONTACT_WHATSAPP_DISPLAY, FREE_TEAM_QUOTA, planWhatsAppMessage } from '@/utils/contact';
import api from '@/api/client';

export default function DashboardPage() {
  const role = getAuthRole();
  const user = getAuthUser();
  const org = isOrgRole(role);
  const location = useLocation();
  const navigate = useNavigate();
  const flash = (location.state as { success?: string } | null)?.success;
  const [successMsg, setSuccessMsg] = useState(flash || '');

  useEffect(() => {
    if (!flash) return;
    setSuccessMsg(flash);
    navigate(location.pathname, { replace: true, state: {} });
    const t = setTimeout(() => setSuccessMsg(''), 4000);
    return () => clearTimeout(t);
  }, [flash, location.pathname, navigate]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/statistics/dashboard').then((r) => r.data),
  });

  const { data: plan } = useQuery({
    queryKey: ['me-plan'],
    queryFn: () => api.get('/me/plan').then((r) => r.data),
    enabled: org,
  });

  const atLimit =
    org &&
    role !== 'ADMIN' &&
    plan &&
    !plan.unlimited &&
    Number(plan.usedTeams) >= Number(plan.effectiveMaxTeams);

  const indicators = [
    { key: 'championships', label: 'Competições', icon: Trophy },
    { key: 'teams', label: 'Equipes', icon: Users },
    { key: 'matches', label: 'Partidas', icon: Calendar },
    { key: 'goals', label: 'Gols', icon: Activity },
  ] as const;

  return (
    <div className="space-y-8">
      <AppPageHeader
        title={`Olá, ${user?.name?.split(' ')[0] || 'bem-vindo'}`}
        description={`${role ? ROLE_LABELS[role] : ''} · painel operacional`}
      />

      {successMsg && <FigmaSuccessBanner message={successMsg} />}
      {isError && <FigmaErrorBanner message="Erro ao carregar o painel." />}

      {role === 'ADMIN' && (
        <FigmaPanel className="border border-liga-blue/30">
          <p className="font-display text-white/80">Libere a cota de times das organizações após o pagamento.</p>
          <Link to="/admin/planos" className="liga-btn-primary mt-4 inline-flex text-sm">
            Liberação de planos
          </Link>
        </FigmaPanel>
      )}

      {org && plan && role !== 'ADMIN' && (
        <FormSection title="Plano e cota" description="Acompanhe o uso de vagas de equipes.">
          <p className="font-display text-3xl font-bold text-white">
            {plan.usedTeams}/{plan.effectiveMaxTeams}
            <span className="ml-2 text-base font-medium text-white/55">
              {plan.planActive ? 'plano ativo' : `grátis (até ${FREE_TEAM_QUOTA})`}
            </span>
          </p>
          {atLimit && (
            <div className="mt-3 space-y-3">
              <FigmaErrorBanner message="Limite de times atingido." />
              <a
                href={planWhatsAppMessage(`Meu e-mail: ${user?.email || ''}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="liga-btn-primary inline-flex items-center gap-2 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp {CONTACT_WHATSAPP_DISPLAY}
              </a>
            </div>
          )}
        </FormSection>
      )}

      <FormSection title="Indicadores" description="Resumo da sua conta.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {indicators.map(({ key, label, icon: Icon }) => (
            <div key={key} className="rounded-xl border border-white/10 bg-black/20 p-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-sm text-white/60">{label}</p>
                <Icon className="h-4 w-4 text-liga-blue" />
              </div>
              {isLoading ? (
                <Skeleton className="mt-3 h-8 w-16 bg-white/10" />
              ) : (
                <p className="mt-2 font-display text-3xl font-bold text-white">{data?.[key] ?? 0}</p>
              )}
            </div>
          ))}
        </div>
      </FormSection>

      <FormSection title="Próximos passos" description="Ações principais sem poluir a tela.">
        {org ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <Link to="/championships/new" className="rounded-xl border border-liga-blue/40 bg-liga-blue/10 p-4 hover:bg-liga-blue/20">
              <p className="font-display font-semibold text-white">Criar competição</p>
              <p className="mt-1 font-display text-sm text-white/55">Novo torneio com categorias e limites</p>
            </Link>
            <Link to="/championships" className="rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
              <p className="font-display font-semibold text-white">Abrir competição</p>
              <p className="mt-1 font-display text-sm text-white/55">Jogos, presença e relatórios</p>
            </Link>
            <Link to="/teams" className="rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
              <p className="font-display font-semibold text-white">Equipes</p>
              <p className="mt-1 font-display text-sm text-white/55">Listar e cadastrar times</p>
            </Link>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <Link
              to={user?.teamId ? `/teams/${user.teamId}` : '/teams/new'}
              className="rounded-xl border border-liga-blue/40 bg-liga-blue/10 p-4 hover:bg-liga-blue/20"
            >
              <p className="inline-flex items-center gap-2 font-display font-semibold text-white">
                <Shield className="h-4 w-4" /> {user?.teamId ? 'Meu time' : 'Criar meu time'}
              </p>
              <p className="mt-1 font-display text-sm text-white/55">Atletas e comissão</p>
            </Link>
            <Link to="/championships/join" className="rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
              <p className="inline-flex items-center gap-2 font-display font-semibold text-white">
                <KeyRound className="h-4 w-4" /> Entrar no torneio
              </p>
              <p className="mt-1 font-display text-sm text-white/55">Usar código da organização</p>
            </Link>
            <Link to="/championships" className="rounded-xl border border-white/10 bg-white/5 p-4 hover:bg-white/10">
              <p className="inline-flex items-center gap-2 font-display font-semibold text-white">
                Meus torneios <ArrowRight className="h-4 w-4" />
              </p>
              <p className="mt-1 font-display text-sm text-white/55">Partidas e tabela</p>
            </Link>
          </div>
        )}
      </FormSection>
    </div>
  );
}

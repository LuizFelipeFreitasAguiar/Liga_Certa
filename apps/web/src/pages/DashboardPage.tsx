import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Users, Calendar, TrendingUp, ArrowRight, KeyRound, Shield, MessageCircle } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel, FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { Skeleton } from '@/design-system/components';
import { getAuthRole, getAuthUser } from '@/utils/auth';
import { ROLE_LABELS, isOrgRole } from '@/utils/labels';
import { CONTACT_WHATSAPP_DISPLAY, FREE_TEAM_QUOTA, planWhatsAppMessage } from '@/utils/contact';
import api from '@/api/client';

const stats = [
  { key: 'championships', label: 'Campeonatos', icon: Trophy },
  { key: 'teams', label: 'Times', icon: Users },
  { key: 'matches', label: 'Partidas', icon: Calendar },
  { key: 'goals', label: 'Gols', icon: TrendingUp },
] as const;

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

  const quickLinks = org
    ? [
        { to: '/championships/new', label: 'Criar campeonato', desc: 'Comece um novo torneio' },
        { to: '/championships', label: 'Abrir torneio', desc: 'Partidas, tabela e estatísticas' },
        { to: '/teams', label: 'Times', desc: 'Cadastre equipes dentro da cota' },
      ]
    : [
        { to: user?.teamId ? `/teams/${user.teamId}` : '/teams/new', label: user?.teamId ? 'Meu time' : 'Criar meu time', desc: 'Cadastre atletas e comissão' },
        { to: '/championships/join', label: 'Entrar no torneio', desc: 'Vincule o time com o código' },
        { to: '/championships', label: 'Meus torneios', desc: 'Torneios em que você participa' },
      ];

  const atLimit =
    org &&
    role !== 'ADMIN' &&
    plan &&
    !plan.unlimited &&
    Number(plan.usedTeams) >= Number(plan.effectiveMaxTeams);

  return (
    <div>
      <AppPageHeader
        title={`Olá, ${user?.name?.split(' ')[0] || 'bem-vindo'}!`}
        description={`${role ? ROLE_LABELS[role] : ''} — painel rápido e direto.`}
      />

      {successMsg && (
        <div className="mb-4">
          <FigmaSuccessBanner message={successMsg} />
        </div>
      )}

      {isError && (
        <FigmaErrorBanner message="Erro ao carregar o painel. Tente novamente em instantes." />
      )}

      {org && plan && role !== 'ADMIN' && (
        <FigmaPanel className="mb-6">
          <p className="font-display text-sm text-white/60">Cota de times</p>
          <p className="mt-1 font-display text-2xl font-bold text-white">
            {plan.usedTeams}/{plan.effectiveMaxTeams}
            <span className="ml-2 text-base font-medium text-white/60">
              {plan.planActive ? 'plano ativo' : `grátis (até ${FREE_TEAM_QUOTA})`}
            </span>
          </p>
          {plan.planExpiresAt && plan.planActive && (
            <p className="mt-1 font-display text-sm text-white/50">
              Válido até {new Date(plan.planExpiresAt).toLocaleDateString('pt-BR')}
            </p>
          )}
          {atLimit && (
            <div className="mt-4">
              <FigmaErrorBanner message="Limite de times atingido. Assine o plano para o admin liberar mais vagas." />
              <a
                href={planWhatsAppMessage(`Meu e-mail: ${user?.email || ''}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="liga-btn-primary mt-3 inline-flex items-center gap-2 text-sm"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp {CONTACT_WHATSAPP_DISPLAY}
              </a>
            </div>
          )}
        </FigmaPanel>
      )}

      {role === 'ADMIN' && (
        <FigmaPanel className="mb-6 border border-liga-blue/30">
          <p className="font-display text-white/80">
            Libere a cota de times das organizações após o pagamento.
          </p>
          <Link to="/admin/planos" className="liga-btn-primary mt-4 inline-flex text-sm">
            Abrir liberação de planos
          </Link>
        </FigmaPanel>
      )}

      <FigmaPanel className="mb-8 border border-liga-blue/20 bg-gradient-to-r from-liga-panel/80 to-liga-navy-deep/80">
        {org ? (
          <>
            <p className="font-display text-lg text-white/80">
              Crie torneios, lance placares e compartilhe a tabela. A cota de times controla o plano.
            </p>
            <Link to="/championships/new" className="liga-btn-primary mt-6 inline-flex items-center gap-2">
              Criar um torneio <ArrowRight className="h-5 w-5" />
            </Link>
          </>
        ) : (
          <>
            <p className="font-display text-lg text-white/80">
              Crie seu time quando quiser. Ao entrar no torneio com o código, os dados do time são aproveitados.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {user?.teamId ? (
                <Link to={`/teams/${user.teamId}`} className="liga-btn-primary inline-flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Abrir meu time
                </Link>
              ) : (
                <Link to="/teams/new" className="liga-btn-primary inline-flex items-center gap-2">
                  <Shield className="h-4 w-4" /> Criar meu time
                </Link>
              )}
              <Link to="/championships/join" className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10">
                <KeyRound className="h-4 w-4" /> Entrar com código
              </Link>
            </div>
          </>
        )}
      </FigmaPanel>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(({ key, label, icon: Icon }, i) => (
          <motion.div
            key={key}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="liga-card-championship"
          >
            <div className="flex items-center justify-between">
              <p className="font-display text-sm text-white/70">{label}</p>
              <Icon className="h-5 w-5 text-liga-blue" />
            </div>
            {isLoading ? (
              <Skeleton className="mt-3 h-8 w-16 bg-white/10" />
            ) : (
              <p className="mt-2 font-display text-3xl font-bold text-white">{data?.[key] ?? 0}</p>
            )}
          </motion.div>
        ))}
      </div>

      <h2 className="mb-4 mt-10 font-display text-xl font-semibold text-white">Acesso rápido</h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {quickLinks.map((link, i) => (
          <motion.div key={link.to} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.05 }}>
            <Link to={link.to} className="block rounded-2xl bg-liga-panel/50 p-5 transition hover:bg-liga-panel/80">
              <p className="font-display font-semibold text-white">{link.label}</p>
              <p className="mt-1 font-display text-sm text-white/60">{link.desc}</p>
            </Link>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

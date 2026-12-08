import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, Users, Calendar, TrendingUp, ArrowRight, KeyRound, Shield } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { Skeleton } from '@/design-system/components';
import { getAuthRole, getAuthUser } from '@/utils/auth';
import { ROLE_LABELS, isOrgRole } from '@/utils/labels';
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

  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/statistics/dashboard').then((r) => r.data),
  });

  const quickLinks = org
    ? [
        { to: '/championships/new', label: 'Criar campeonato', desc: 'Comece um novo torneio' },
        { to: '/championships', label: 'Abrir torneio', desc: 'Partidas, tabela e estatísticas' },
        { to: '/teams', label: 'Times', desc: 'Cadastre equipes' },
      ]
    : [
        { to: '/championships', label: 'Meus torneios', desc: 'Torneios em que você participa' },
        { to: '/championships/join', label: 'Entrar no torneio', desc: 'Use o código da organização' },
        { to: user?.teamId ? `/teams/${user.teamId}` : '/championships/join', label: 'Meu time', desc: 'Atletas e comissão' },
      ];

  return (
    <div>
      <AppPageHeader
        title={`Olá, ${user?.name?.split(' ')[0] || 'bem-vindo'}!`}
        description={`${role ? ROLE_LABELS[role] : ''} — painel rápido e direto.`}
      />

      {isError && (
        <FigmaErrorBanner message="Erro ao carregar o painel. Tente novamente em instantes." />
      )}

      <FigmaPanel className="mb-8 border border-liga-blue/20 bg-gradient-to-r from-liga-panel/80 to-liga-navy-deep/80">
        {org ? (
          <>
            <p className="font-display text-lg text-white/80">
              Crie torneios, sorteie chaves, lance placares e compartilhe a tabela com o visitante.
            </p>
            <Link to="/championships/new" className="liga-btn-primary mt-6 inline-flex items-center gap-2">
              Criar um torneio <ArrowRight className="h-5 w-5" />
            </Link>
          </>
        ) : (
          <>
            <p className="font-display text-lg text-white/80">
              Seu e-mail cuida só do seu time: entre no torneio com o código e cadastre atletas e comissão.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/championships/join" className="liga-btn-primary inline-flex items-center gap-2">
                <KeyRound className="h-4 w-4" /> Entrar com código
              </Link>
              {user?.teamId && (
                <Link to={`/teams/${user.teamId}`} className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10">
                  <Shield className="h-4 w-4" /> Abrir meu time
                </Link>
              )}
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

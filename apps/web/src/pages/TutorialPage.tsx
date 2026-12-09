import { Link } from 'react-router-dom';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel } from '@/components/layout/FigmaAppUI';
import { getAuthRole } from '@/utils/auth';
import { isOrgRole } from '@/utils/labels';

const stepsOrg = [
  {
    title: '1. Criar conta Organização',
    body: 'Em Criar conta, escolha “Organização”. Essa conta cria e gerencia só os seus campeonatos.',
    to: '/register',
  },
  {
    title: '2. Criar campeonato',
    body: 'Em Campeonatos → Novo campeonato. Cada torneio fica isolado: times, partidas e tabela não se misturam.',
    to: '/championships/new',
  },
  {
    title: '3. Incluir times (cota)',
    body: 'Grátis: até 4 times. Para mais, assine pelo WhatsApp/e-mail — o admin libera a cota no seu e-mail. Contas de time são livres.',
    to: '/championships',
  },
  {
    title: '4. Criar partidas',
    body: 'Dentro do torneio, aba Partidas → Criar partida. Só aparecem times daquele campeonato.',
    to: '/championships',
  },
  {
    title: '5. Classificação e relatórios',
    body: 'Placar salvo atualiza a tabela. Use Classificação, Artilharia e Relatórios no mesmo torneio.',
    to: '/championships',
  },
];

const stepsTeam = [
  {
    title: '1. Criar conta Time',
    body: 'Em Criar conta, escolha “Time”. Você cuida só do elenco e da comissão do seu clube.',
    to: '/register',
  },
  {
    title: '2. Entrar no torneio',
    body: 'Peça o código à organização e use Entrar no torneio. Informe nome e sigla na primeira vez.',
    to: '/championships/join',
  },
  {
    title: '3. Cadastrar atletas',
    body: 'Em Meu time, cadastre atletas e comissão. A organização não gerencia lista global de atletas.',
    to: '/meu-time',
  },
  {
    title: '4. Acompanhar o campeonato',
    body: 'Em Meus torneios abra o campeonato para ver partidas, classificação e artilharia.',
    to: '/championships',
  },
];

const stepsVisitor = [
  {
    title: 'Visitante (sem login)',
    body: 'Use a página pública do torneio (/p/código) ou Visitante na home para ver tabela e resultados.',
    to: '/visitante',
  },
];

export default function TutorialPage() {
  const role = getAuthRole();
  const org = isOrgRole(role);
  const steps = role === 'TEAM' ? stepsTeam : org ? stepsOrg : [...stepsOrg, ...stepsTeam];

  return (
    <div>
      <AppPageHeader
        title="Tutorial"
        description="Passo a passo para criar conta, campeonatos, times e atletas."
      />

      <div className="mb-8 grid gap-4 lg:grid-cols-3">
        <FigmaPanel>
          <h2 className="font-display text-lg font-semibold text-white">Organização</h2>
          <p className="mt-2 font-display text-sm text-white/70">
            Cria campeonatos, inclui/remove times, monta partidas e publica resultados. Só vê dados dos próprios torneios.
          </p>
        </FigmaPanel>
        <FigmaPanel>
          <h2 className="font-display text-lg font-semibold text-white">Time</h2>
          <p className="mt-2 font-display text-sm text-white/70">
            Entra com código, cadastra atletas e comissão do próprio elenco. Não altera placares de outros.
          </p>
        </FigmaPanel>
        <FigmaPanel>
          <h2 className="font-display text-lg font-semibold text-white">Visitante</h2>
          <p className="mt-2 font-display text-sm text-white/70">
            Sem conta: consulta classificação e resultados pelo link público do campeonato.
          </p>
        </FigmaPanel>
      </div>

      <ol className="space-y-4">
        {steps.map((s) => (
          <li key={s.title}>
            <FigmaPanel>
              <h3 className="font-display text-xl font-semibold text-white">{s.title}</h3>
              <p className="mt-2 font-display text-white/70">{s.body}</p>
              <Link to={s.to} className="liga-btn-primary mt-4 inline-flex text-sm">
                Ir agora
              </Link>
            </FigmaPanel>
          </li>
        ))}
        {stepsVisitor.map((s) => (
          <li key={s.title}>
            <FigmaPanel>
              <h3 className="font-display text-xl font-semibold text-white">{s.title}</h3>
              <p className="mt-2 font-display text-white/70">{s.body}</p>
              <Link to={s.to} className="mt-4 inline-flex font-display text-sm text-liga-blue hover:underline">
                Abrir visitante →
              </Link>
            </FigmaPanel>
          </li>
        ))}
      </ol>
    </div>
  );
}

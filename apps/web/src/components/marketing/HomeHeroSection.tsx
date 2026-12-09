import { Link } from 'react-router-dom';
import { CalendarCheck, QrCode, Shield, Trophy } from 'lucide-react';

const highlights = [
  { icon: Trophy, label: 'Competição', text: 'Categorias, regulamento e grupos' },
  { icon: Shield, label: 'Equipes', text: 'Elenco, documentos e responsáveis' },
  { icon: QrCode, label: 'Presença', text: 'Leitura de QR no dia do jogo' },
  { icon: CalendarCheck, label: 'Jogos', text: 'Tabela, súmula e classificação' },
];

export function HomeHeroSection() {
  return (
    <section id="inicio" className="mx-auto max-w-6xl px-6 pb-16 pt-6 lg:px-8 lg:pb-20 lg:pt-10">
      <div className="max-w-3xl">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.18em] text-liga-blue">
          Gestão de campeonatos
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold leading-tight text-white sm:text-5xl">
          Monte o campeonato e acompanhe cada etapa no mesmo lugar.
        </h1>
        <p className="mt-4 max-w-2xl font-display text-base leading-relaxed text-white/75 sm:text-lg">
          Inscrições, equipes, atletas, partidas e presença por QR. A organização vê o que falta.
          O mesário registra o dia. O responsável acompanha o comprovante.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/register" className="liga-btn-primary">
            Criar conta da organização
          </Link>
          <a href="#planos" className="liga-btn-outline">
            Ver planos
          </a>
        </div>
      </div>

      <div className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {highlights.map(({ icon: Icon, label, text }) => (
          <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <Icon className="h-5 w-5 text-liga-blue" />
            <p className="mt-3 font-display text-sm font-semibold text-white">{label}</p>
            <p className="mt-1 font-display text-sm text-white/60">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

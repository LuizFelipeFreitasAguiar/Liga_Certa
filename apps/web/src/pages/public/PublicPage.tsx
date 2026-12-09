import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HeroBackground, MarketingHeader } from '@/components/layout/MarketingLayout';
import {
  FigmaPanel,
  FigmaTable,
  FigmaTableHead,
  FigmaTableBody,
  FigmaTableRow,
  FigmaTableCell,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import { statusLabel } from '@/utils/labels';
import api from '@/api/client';

type StandingRow = {
  id: string;
  teamName?: string;
  team?: { name: string };
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
};

type MatchRow = {
  id: string;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
  status: string;
  scheduledAt: string;
};

export default function PublicPage() {
  const { slug } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['public', slug],
    queryFn: () => api.get(`/public/${slug}`).then((r) => r.data),
    enabled: !!slug,
  });

  if (isLoading) {
    return (
      <HeroBackground>
        <LoadingState message="Carregando..." className="min-h-screen" />
      </HeroBackground>
    );
  }

  if (isError || !data) {
    return (
      <HeroBackground>
        <MarketingHeader />
        <div className="flex min-h-[60vh] items-center justify-center px-6">
          <FigmaPanel className="text-center">
            <p className="font-display text-xl text-white">Página pública não encontrada.</p>
            <Link to="/visitante" className="liga-btn-primary mt-6 inline-flex">Ver campeonatos</Link>
          </FigmaPanel>
        </div>
      </HeroBackground>
    );
  }

  const standings: StandingRow[] = data.standings || [];
  const matches: MatchRow[] = data.matches || [];

  return (
    <div className="min-h-screen bg-liga-navy">
      <HeroBackground>
        <MarketingHeader variant="solid" />
        <div className="mx-auto max-w-5xl px-6 pb-16 pt-8 lg:px-12">
          <p className="font-display text-sm font-semibold uppercase tracking-wide text-liga-blue">
            {statusLabel(data.type) || 'Campeonato'}
          </p>
          <h1 className="mt-2 font-display text-4xl font-bold text-white">{data.title}</h1>
          {data.season && (
            <p className="mt-2 font-display text-lg text-white/70">Temporada {data.season}</p>
          )}

          {standings.length > 0 && (
            <FigmaPanel className="mt-10 overflow-x-auto">
              <h2 className="mb-6 font-display text-2xl font-semibold text-white">Classificação</h2>
              <FigmaTable>
                <FigmaTableHead>
                  <FigmaTableCell header>#</FigmaTableCell>
                  <FigmaTableCell header>Time</FigmaTableCell>
                  <FigmaTableCell header className="text-center">J</FigmaTableCell>
                  <FigmaTableCell header className="text-center">V</FigmaTableCell>
                  <FigmaTableCell header className="text-center">E</FigmaTableCell>
                  <FigmaTableCell header className="text-center">D</FigmaTableCell>
                  <FigmaTableCell header className="text-center">GP</FigmaTableCell>
                  <FigmaTableCell header className="text-center">GC</FigmaTableCell>
                  <FigmaTableCell header className="text-center">Pts</FigmaTableCell>
                </FigmaTableHead>
                <FigmaTableBody>
                  {standings.map((s, i) => (
                    <FigmaTableRow key={s.id}>
                      <FigmaTableCell>{i + 1}</FigmaTableCell>
                      <FigmaTableCell className="font-semibold">{s.teamName || s.team?.name || '-'}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.played}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.wins}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.draws}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.losses}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.goalsFor}</FigmaTableCell>
                      <FigmaTableCell className="text-center">{s.goalsAgainst}</FigmaTableCell>
                      <FigmaTableCell className="text-center font-bold text-liga-blue">{s.points}</FigmaTableCell>
                    </FigmaTableRow>
                  ))}
                </FigmaTableBody>
              </FigmaTable>
            </FigmaPanel>
          )}

          {matches.length > 0 && (
            <FigmaPanel className="mt-8 overflow-x-auto">
              <h2 className="mb-6 font-display text-2xl font-semibold text-white">Resultados e confrontos</h2>
              <FigmaTable>
                <FigmaTableHead>
                  <FigmaTableCell header>Mandante</FigmaTableCell>
                  <FigmaTableCell header className="text-center">Placar</FigmaTableCell>
                  <FigmaTableCell header>Visitante</FigmaTableCell>
                  <FigmaTableCell header>Status</FigmaTableCell>
                  <FigmaTableCell header>Data</FigmaTableCell>
                </FigmaTableHead>
                <FigmaTableBody>
                  {matches.map((m) => (
                    <FigmaTableRow key={m.id}>
                      <FigmaTableCell className="font-semibold">{m.homeName}</FigmaTableCell>
                      <FigmaTableCell className="text-center font-bold text-liga-blue">
                        {m.homeScore ?? '-'} x {m.awayScore ?? '-'}
                      </FigmaTableCell>
                      <FigmaTableCell className="font-semibold">{m.awayName}</FigmaTableCell>
                      <FigmaTableCell>{statusLabel(m.status)}</FigmaTableCell>
                      <FigmaTableCell>
                        {m.scheduledAt ? new Date(m.scheduledAt).toLocaleString('pt-BR') : '—'}
                      </FigmaTableCell>
                    </FigmaTableRow>
                  ))}
                </FigmaTableBody>
              </FigmaTable>
            </FigmaPanel>
          )}

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/visitante" className="liga-btn-primary inline-flex text-sm">Outros campeonatos</Link>
            <Link to="/login" className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
              Entrar na conta
            </Link>
          </div>
        </div>
      </HeroBackground>
    </div>
  );
}

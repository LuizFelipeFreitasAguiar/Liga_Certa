import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  FigmaEmptyPanel,
  FigmaErrorBanner,
  FigmaTable,
  FigmaTableHead,
  FigmaTableBody,
  FigmaTableRow,
  FigmaTableCell,
} from '@/components/layout/FigmaAppUI';
import { TeamBadge } from '@/components/TeamBadge';
import { LoadingState } from '@/design-system/components';
import { cn } from '@/utils/cn';
import api from '@/api/client';

type StatRow = {
  playerId: string;
  playerName: string;
  playerNumber?: number;
  teamId: string;
  teamName: string;
  teamShortName?: string;
  teamShield?: string | null;
  total: number;
};

type Tab = 'goals' | 'assists' | 'yellowCards' | 'redCards';

const TABS: { id: Tab; label: string; empty: string }[] = [
  { id: 'goals', label: 'Gols', empty: 'Nenhum gol lançado ainda.' },
  { id: 'assists', label: 'Assistências', empty: 'Nenhuma assistência lançada ainda.' },
  { id: 'yellowCards', label: 'Amarelos', empty: 'Nenhum cartão amarelo.' },
  { id: 'redCards', label: 'Vermelhos', empty: 'Nenhum cartão vermelho.' },
];

export default function ChampionshipTopScorersPage() {
  const { id } = useParams();
  const [tab, setTab] = useState<Tab>('goals');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['player-stats', id],
    queryFn: () =>
      api
        .get<{ goals: StatRow[]; assists: StatRow[]; yellowCards: StatRow[]; redCards: StatRow[] }>(
          '/statistics/player-stats',
          { params: { championshipId: id } },
        )
        .then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando estatísticas de atletas..." />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar estatísticas." />;

  const rows = data?.[tab] || [];
  const meta = TABS.find((t) => t.id === tab)!;

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl font-semibold text-white">Atletas do torneio</h2>
      <p className="mb-6 font-display text-sm text-white/60">
        Gols e assistências separados. Cartões ajudam no controle de suspensão.
      </p>

      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'rounded-xl px-4 py-2 font-display text-sm transition',
              tab === t.id
                ? 'bg-liga-blue/20 text-liga-blue ring-1 ring-liga-blue/40'
                : 'text-white/60 hover:bg-white/10 hover:text-white',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {!rows.length ? (
        <FigmaEmptyPanel title={meta.empty} description="Lance os eventos na súmula da partida." />
      ) : (
        <FigmaTable>
          <FigmaTableHead>
            <FigmaTableCell header>#</FigmaTableCell>
            <FigmaTableCell header>Atleta</FigmaTableCell>
            <FigmaTableCell header>Time</FigmaTableCell>
            <FigmaTableCell header className="text-center">{meta.label}</FigmaTableCell>
          </FigmaTableHead>
          <FigmaTableBody>
            {rows.map((row, i) => (
              <FigmaTableRow key={`${tab}-${row.playerId}`}>
                <FigmaTableCell>{i + 1}</FigmaTableCell>
                <FigmaTableCell className="font-semibold">
                  {row.playerNumber != null ? `#${row.playerNumber} ` : ''}
                  {row.playerName}
                </FigmaTableCell>
                <FigmaTableCell>
                  <TeamBadge
                    name={row.teamName}
                    shortName={row.teamShortName}
                    shieldUrl={row.teamShield}
                    size="sm"
                  />
                </FigmaTableCell>
                <FigmaTableCell className="text-center font-bold text-liga-blue">{row.total}</FigmaTableCell>
              </FigmaTableRow>
            ))}
          </FigmaTableBody>
        </FigmaTable>
      )}
    </div>
  );
}

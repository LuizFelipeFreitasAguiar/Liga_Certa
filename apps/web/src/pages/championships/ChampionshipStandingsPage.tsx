import { useOutletContext, useParams } from 'react-router-dom';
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
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Standing } from '@/types';

type Ctx = { canManage: boolean };

export default function ChampionshipStandingsPage() {
  const { id } = useParams();
  useOutletContext<Ctx>();

  const { data: standings, isLoading, isError } = useQuery({
    queryKey: ['standings', id],
    queryFn: () => api.get<Standing[]>('/standings', { params: { championshipId: id } }).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando classificação..." />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar classificação." />;

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl font-semibold text-white">Classificação</h2>
      <p className="mb-6 font-display text-sm text-white/60">Tabela deste torneio (J V E D GP GC Pts).</p>
      {!standings?.length ? (
        <FigmaEmptyPanel title="Classificação vazia" description="A tabela aparece quando houver partidas finalizadas." />
      ) : (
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
                <FigmaTableCell className="font-semibold">{s.teamName}</FigmaTableCell>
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
      )}
    </div>
  );
}

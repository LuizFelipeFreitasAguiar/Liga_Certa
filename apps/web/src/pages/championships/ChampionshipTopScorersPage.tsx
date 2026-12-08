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
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';

type Scorer = {
  player_id?: string;
  player_name?: string;
  team_name?: string;
  goals?: number;
  playerId?: string;
  playerName?: string;
  teamName?: string;
};

export default function ChampionshipTopScorersPage() {
  const { id } = useParams();

  const { data, isLoading, isError } = useQuery({
    queryKey: ['top-scorers', id],
    queryFn: () =>
      api
        .get<Scorer[]>('/statistics/top-scorers', { params: { championshipId: id } })
        .then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando artilharia..." />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar artilharia." />;

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl font-semibold text-white">Artilharia</h2>
      <p className="mb-6 font-display text-sm text-white/60">Gols marcados neste torneio.</p>
      {!data?.length ? (
        <FigmaEmptyPanel title="Sem gols registrados" description="A artilharia aparece quando houver gols lançados." />
      ) : (
        <FigmaTable>
          <FigmaTableHead>
            <FigmaTableCell header>#</FigmaTableCell>
            <FigmaTableCell header>Atleta</FigmaTableCell>
            <FigmaTableCell header>Time</FigmaTableCell>
            <FigmaTableCell header className="text-center">Gols</FigmaTableCell>
          </FigmaTableHead>
          <FigmaTableBody>
            {data.map((row, i) => (
              <FigmaTableRow key={row.player_id || row.playerId || i}>
                <FigmaTableCell>{i + 1}</FigmaTableCell>
                <FigmaTableCell className="font-semibold">{row.player_name || row.playerName}</FigmaTableCell>
                <FigmaTableCell>{row.team_name || row.teamName}</FigmaTableCell>
                <FigmaTableCell className="text-center font-bold text-liga-blue">{row.goals ?? 0}</FigmaTableCell>
              </FigmaTableRow>
            ))}
          </FigmaTableBody>
        </FigmaTable>
      )}
    </div>
  );
}

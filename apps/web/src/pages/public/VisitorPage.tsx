import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { HeroBackground, MarketingHeader } from '@/components/layout/MarketingLayout';
import {
  FigmaPanel,
  FigmaTable,
  FigmaTableHead,
  FigmaTableBody,
  FigmaTableRow,
  FigmaTableCell,
  FigmaEmptyPanel,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import { statusLabel } from '@/utils/labels';
import api from '@/api/client';

type PublicChamp = {
  id: string;
  name: string;
  season: string;
  status: string;
  slug?: string;
};

export default function VisitorPage() {
  const { data: championships, isLoading } = useQuery({
    queryKey: ['public-championships'],
    queryFn: () => api.get<PublicChamp[]>('/public/championships').then((r) => r.data),
  });

  return (
    <div className="min-h-screen bg-liga-navy">
      <HeroBackground>
        <MarketingHeader variant="solid" />
        <div className="mx-auto max-w-5xl px-6 pb-16 pt-8 lg:px-12">
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Área do visitante</h1>
          <p className="mt-2 font-display text-lg text-white/70">
            Veja tabelas, resultados e estatísticas sem precisar entrar na conta.
          </p>

          {isLoading ? (
            <LoadingState message="Carregando campeonatos..." className="mt-10 text-white" />
          ) : !championships?.length ? (
            <div className="mt-10">
              <FigmaEmptyPanel
                title="Nenhum campeonato público"
                description="Quando houver campeonatos ativos, eles aparecem aqui."
              />
            </div>
          ) : (
            <div className="mt-10 space-y-4">
              {championships.map((c) => (
                <FigmaPanel key={c.id} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-white">{c.name}</h2>
                    <p className="font-display text-sm text-white/60">
                      Temporada {c.season} · {statusLabel(c.status)}
                    </p>
                  </div>
                  {c.slug ? (
                    <Link to={`/p/${c.slug}`} className="liga-btn-primary inline-flex text-sm">
                      Ver tabela e resultados
                    </Link>
                  ) : (
                    <span className="font-display text-sm text-white/40">Sem link público</span>
                  )}
                </FigmaPanel>
              ))}
            </div>
          )}

          <FigmaPanel className="mt-10">
            <h2 className="mb-4 font-display text-lg font-semibold text-white">Como ler a tabela</h2>
            <FigmaTable>
              <FigmaTableHead>
                <FigmaTableCell header>Sigla</FigmaTableCell>
                <FigmaTableCell header>Significado</FigmaTableCell>
              </FigmaTableHead>
              <FigmaTableBody>
                {[
                  ['J', 'Jogos'],
                  ['V', 'Vitórias'],
                  ['E', 'Empates'],
                  ['D', 'Derrotas'],
                  ['GP', 'Gols pró'],
                  ['GC', 'Gols contra'],
                  ['Pts', 'Pontos'],
                ].map(([sigla, nome]) => (
                  <FigmaTableRow key={sigla}>
                    <FigmaTableCell className="font-semibold text-liga-blue">{sigla}</FigmaTableCell>
                    <FigmaTableCell>{nome}</FigmaTableCell>
                  </FigmaTableRow>
                ))}
              </FigmaTableBody>
            </FigmaTable>
          </FigmaPanel>
        </div>
      </HeroBackground>
    </div>
  );
}

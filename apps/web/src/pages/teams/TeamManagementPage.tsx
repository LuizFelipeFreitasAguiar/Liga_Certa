import { useParams, Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaErrorBanner,
  FigmaEmptyPanel,
  FigmaTable,
  FigmaTableHead,
  FigmaTableBody,
  FigmaTableRow,
  FigmaTableCell,
} from '@/components/layout/FigmaAppUI';
import { BackLink } from '@/components/BackLink';
import { LoadingState } from '@/design-system/components';
import { getAuthRole, getAuthUser } from '@/utils/auth';
import { isOrgRole } from '@/utils/labels';
import { isoToBr } from '@/utils/dates';
import api from '@/api/client';

export default function TeamManagementPage() {
  const { id } = useParams();
  const user = getAuthUser();
  const role = getAuthRole();

  if (role === 'TEAM' && user?.teamId && id && user.teamId !== id) {
    return <Navigate to={`/teams/${user.teamId}`} replace />;
  }

  const { data, isLoading, isError } = useQuery({
    queryKey: ['team', id],
    queryFn: () => api.get(`/teams/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <LoadingState message="Carregando time..." />;
  if (isError || !data) {
    return (
      <div>
        <AppPageHeader title="Gestão do time" />
        <FigmaErrorBanner message="Time não encontrado ou sem permissão." />
      </div>
    );
  }

  const canEdit = isOrgRole(role) || (role === 'TEAM' && user?.teamId === id);
  const newPlayerTo = `/players/new?teamId=${id}`;
  const newCoachTo = `/coaches/new?teamId=${id}`;

  return (
    <div>
      {data.championshipId ? (
        <BackLink to={`/championships/${data.championshipId}`} label="Voltar ao campeonato" />
      ) : (
        <BackLink to="/dashboard" label="Voltar ao início" />
      )}
      <AppPageHeader
        title={data.name}
        description={`Sigla: ${data.shortName} — atletas e comissão só deste time.`}
        actionTo={canEdit ? newPlayerTo : undefined}
        actionLabel={canEdit ? 'Novo atleta' : undefined}
      />

      {canEdit && (
        <div className="mb-6 flex flex-wrap gap-3">
          <Link to={newPlayerTo} className="liga-btn-primary inline-flex text-sm">Cadastrar atleta</Link>
          <Link to={newCoachTo} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
            Cadastrar comissão
          </Link>
          <Link to={`/teams/${id}/edit`} className="rounded-xl border border-white/20 px-4 py-2 font-display text-sm text-white hover:bg-white/10">
            Editar dados do time
          </Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <FigmaPanel>
          <h3 className="font-display text-xl font-semibold text-white">Elenco</h3>
          {!data.players?.length ? (
            <div className="mt-4">
              <FigmaEmptyPanel title="Time sem atletas cadastrados" description="A equipe já participa da competição. Cadastre os atletas quando quiser." />
            </div>
          ) : (
            <FigmaTable>
              <FigmaTableHead>
                <FigmaTableCell header>#</FigmaTableCell>
                <FigmaTableCell header>Nome</FigmaTableCell>
                <FigmaTableCell header>Nasc.</FigmaTableCell>
                <FigmaTableCell header>Posição</FigmaTableCell>
              </FigmaTableHead>
              <FigmaTableBody>
                {data.players.map(
                  (p: {
                    id: string;
                    name: string;
                    number: number;
                    position: string;
                    birthDate?: string;
                    photoUrl?: string;
                  }) => (
                    <FigmaTableRow key={p.id}>
                      <FigmaTableCell>
                        <div className="flex items-center gap-2">
                          {p.photoUrl ? (
                            <img src={p.photoUrl} alt="" className="h-8 w-8 rounded-full object-cover" />
                          ) : null}
                          {p.number}
                        </div>
                      </FigmaTableCell>
                      <FigmaTableCell className="font-semibold">
                        {canEdit ? (
                          <Link to={`/players/${p.id}/edit?teamId=${id}`} className="hover:text-liga-blue hover:underline">
                            {p.name}
                          </Link>
                        ) : (
                          p.name
                        )}
                      </FigmaTableCell>
                      <FigmaTableCell className="text-white/70">{isoToBr(p.birthDate) || '—'}</FigmaTableCell>
                      <FigmaTableCell className="text-liga-blue">{p.position}</FigmaTableCell>
                    </FigmaTableRow>
                  ),
                )}
              </FigmaTableBody>
            </FigmaTable>
          )}
        </FigmaPanel>
        <FigmaPanel>
          <h3 className="font-display text-xl font-semibold text-white">Comissão técnica</h3>
          {!data.coaches?.length && !data.staff?.length ? (
            <p className="mt-4 font-display text-white/60">Ninguém cadastrado na comissão.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {(data.coaches || []).map((c: { id: string; name: string }) => (
                <li key={c.id} className="rounded-xl bg-liga-navy-deep/60 px-4 py-3 font-display text-white">
                  {c.name} <span className="text-white/50">· Técnico</span>
                </li>
              ))}
              {(data.staff || []).map((s: { id: string; name: string; role: string }) => (
                <li key={s.id} className="rounded-xl bg-liga-navy-deep/60 px-4 py-3 font-display text-white">
                  {s.name}
                </li>
              ))}
            </ul>
          )}
        </FigmaPanel>
      </div>
    </div>
  );
}

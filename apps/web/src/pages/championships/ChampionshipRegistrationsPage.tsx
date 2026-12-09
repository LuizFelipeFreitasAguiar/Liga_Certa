import { useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FigmaPanel, FigmaInput, FigmaSelect, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Championship } from '@/types';
import { isoToBr } from '@/utils/dates';

type Ctx = { championshipId: string; championship: Championship };

type Row = {
  id: string;
  name: string;
  teamName: string;
  categoryName?: string;
  birthDate?: string;
  ageAtReference?: number;
  registrationNumber?: string;
  registrationStatus?: string;
  consentCount?: number;
  qrToken?: string;
  documentNumber?: string;
};

export default function ChampionshipRegistrationsPage() {
  const { championshipId } = useOutletContext<Ctx>();
  const qc = useQueryClient();
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);

  const { data: dash } = useQuery({
    queryKey: ['youth-dashboard', championshipId],
    queryFn: () => api.get(`/championships/${championshipId}/youth-dashboard`).then((r) => r.data),
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ['registrations', championshipId, status, q, page],
    queryFn: () =>
      api
        .get<{ data: Row[]; total: number; pageSize: number }>(`/championships/${championshipId}/registrations`, {
          params: { status: status || undefined, q: q || undefined, page, pageSize: 20 },
        })
        .then((r) => r.data),
  });

  const patch = useMutation({
    mutationFn: ({ id, registrationStatus }: { id: string; registrationStatus: string }) =>
      api.patch(`/championships/${championshipId}/registrations/${id}`, { registrationStatus }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['registrations', championshipId] });
      qc.invalidateQueries({ queryKey: ['youth-dashboard', championshipId] });
    },
  });

  if (isLoading) return <LoadingState message="Carregando inscrições..." className="text-white" />;
  if (isError) return <FigmaErrorBanner message="Erro ao carregar inscrições." />;

  const t = dash?.totals;

  return (
    <div className="space-y-6">
      {t && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Equipes', value: t.teams },
            { label: 'Atletas', value: `${t.athletes} / meta ${t.athleteGoal}` },
            { label: '% da meta', value: `${t.percentGoal}%` },
            { label: 'Pendentes', value: t.pending },
            { label: 'Aprovados', value: t.approved },
            { label: 'Incompletos', value: t.incomplete },
            { label: 'Autorizações pendentes', value: t.pendingConsent },
            { label: 'Vagas restantes', value: t.slotsRemaining },
          ].map((card) => (
            <div key={card.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-wide text-white/45">{card.label}</p>
              <p className="mt-1 font-display text-2xl text-white">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      <FigmaPanel>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row">
          <FigmaInput placeholder="Buscar nome ou nº" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
          <FigmaSelect value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">Todas situações</option>
            <option value="PENDING">Pendentes</option>
            <option value="APPROVED">Aprovadas</option>
            <option value="REJECTED">Rejeitadas</option>
            <option value="INCOMPLETE">Incompletas</option>
          </FigmaSelect>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm text-white/90">
            <thead className="text-xs uppercase text-white/45">
              <tr>
                <th className="py-2">Atleta</th>
                <th>Equipe</th>
                <th>Nasc.</th>
                <th>Cat.</th>
                <th>Nº</th>
                <th>Status</th>
                <th>Auth</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {(data?.data || []).map((row) => (
                <tr key={row.id} className="border-t border-white/10">
                  <td className="py-3 font-medium">{row.name}</td>
                  <td>{row.teamName}</td>
                  <td>
                    {isoToBr(row.birthDate)}
                    {row.ageAtReference != null ? ` (${row.ageAtReference}a)` : ''}
                  </td>
                  <td>{row.categoryName || '—'}</td>
                  <td className="font-mono text-xs">{row.registrationNumber}</td>
                  <td>{row.registrationStatus}</td>
                  <td>{(row.consentCount || 0) >= 2 ? 'OK' : 'Pend.'}</td>
                  <td className="space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      className="text-xs text-emerald-300"
                      onClick={() => patch.mutate({ id: row.id, registrationStatus: 'APPROVED' })}
                    >
                      Aprovar
                    </button>
                    <button
                      type="button"
                      className="text-xs text-red-300"
                      onClick={() => patch.mutate({ id: row.id, registrationStatus: 'REJECTED' })}
                    >
                      Rejeitar
                    </button>
                    {row.qrToken && (
                      <Link className="text-xs text-liga-blue" to={`/comprovante/${row.qrToken}`} target="_blank">
                        QR
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between text-sm text-white/60">
          <span>Total: {data?.total ?? 0}</span>
          <div className="flex gap-2">
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">
              Anterior
            </button>
            <span>Pág. {page}</span>
            <button
              type="button"
              disabled={(data?.data.length || 0) < (data?.pageSize || 20)}
              onClick={() => setPage((p) => p + 1)}
              className="disabled:opacity-40"
            >
              Próxima
            </button>
          </div>
        </div>
      </FigmaPanel>
    </div>
  );
}

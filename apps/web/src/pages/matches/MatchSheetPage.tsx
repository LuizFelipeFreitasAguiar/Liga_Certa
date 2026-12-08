import { useParams, Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { AppPageHeader } from '@/layouts/AppLayout';
import { FigmaPanel, FigmaFormField, FigmaFormActions, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState, Badge } from '@/design-system/components';
import api from '@/api/client';
import { getAuthRole, getAuthToken } from '@/utils/auth';

export default function MatchSheetPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const role = getAuthRole();
  const canEdit = role === 'ADMIN' || role === 'ORGANIZER';
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['match-sheet', id],
    queryFn: async () => {
      const res = await api.get(`/matches/${id}/sheet`);
      setNotes(res.data.sheet?.notes ?? '');
      return res.data;
    },
    enabled: Boolean(id),
  });

  const save = useMutation({
    mutationFn: () => api.patch(`/matches/${id}/sheet`, { notes }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['match-sheet', id] }),
  });

  const download = async (format: 'html' | 'pdf' | 'print') => {
    if (!data?.round?.championshipId) return;
    setError(null);
    try {
      const base = import.meta.env.VITE_API_URL || '/api';
      const token = getAuthToken();
      const params = new URLSearchParams({
        championshipId: data.round.championshipId,
        roundNumber: String(data.round.number),
        format: format === 'print' ? 'html' : format,
      });
      const res = await fetch(`${base}/reports/round?${params}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!format) throw new Error('fail');
      const html = await res.text();
      if (format === 'print' || format === 'pdf') {
        const w = window.open('', '_blank');
        if (!w) throw new Error('Pop-up bloqueado');
        w.document.write(html);
        w.document.close();
        if (format === 'print') setTimeout(() => w.print(), 300);
        return;
      }
      const blob = new Blob([html], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sumula-${id}.html`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Não foi possível exportar a súmula.');
    }
  };

  if (isLoading) return <LoadingState />;
  if (isError || !data) return <div className="text-destructive">Erro ao carregar súmula.</div>;

  return (
    <div className="space-y-6">
      <AppPageHeader
        title="Súmula"
        description={`${data.homeTeam?.name} x ${data.awayTeam?.name}`}
      />
      {error && <FigmaErrorBanner message={error} />}
      <FigmaPanel className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-2xl font-semibold text-white">
              {data.homeScore ?? '-'} <span className="text-white/50">x</span> {data.awayScore ?? '-'}
            </p>
            <p className="mt-1 text-sm text-white/60">
              {new Date(data.scheduledAt).toLocaleString('pt-BR')}
              {data.venue ? ` · ${data.venue}` : ''}
            </p>
          </div>
          <Badge variant={data.status === 'FINISHED' ? 'success' : 'secondary'}>{data.status}</Badge>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-white">Mandante — elenco</h3>
            <ul className="space-y-1 text-sm text-white/80">
              {(data.homeTeam?.players ?? []).map((p: { id: string; number: number; name: string }) => (
                <li key={p.id}>#{p.number} {p.name}</li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="mb-2 font-display text-sm font-semibold text-white">Visitante — elenco</h3>
            <ul className="space-y-1 text-sm text-white/80">
              {(data.awayTeam?.players ?? []).map((p: { id: string; number: number; name: string }) => (
                <li key={p.id}>#{p.number} {p.name}</li>
              ))}
            </ul>
          </div>
        </div>

        <div>
          <h3 className="mb-2 font-display text-sm font-semibold text-white">Gols</h3>
          {(data.goals ?? []).length === 0 ? (
            <p className="text-sm text-white/50">Nenhum gol registrado.</p>
          ) : (
            <ul className="space-y-1 text-sm text-white/80">
              {data.goals.map((g: { id: string; minute: number; player: { name: string } }) => (
                <li key={g.id}>{g.minute}' — {g.player.name}</li>
              ))}
            </ul>
          )}
        </div>

        {canEdit ? (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <FigmaFormField label="Observações da súmula">
              <textarea
                className="min-h-28 w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-white outline-none focus:border-liga-blue"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </FigmaFormField>
            <FigmaFormActions submitLabel="Salvar súmula" loading={save.isPending} onCancel={() => history.back()} />
          </form>
        ) : (
          <p className="text-sm text-white/70">{data.sheet?.notes || 'Sem observações.'}</p>
        )}

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => download('print')} className="rounded-xl bg-liga-blue px-4 py-2 text-sm font-semibold text-white">Imprimir</button>
          <button type="button" onClick={() => download('html')} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white">HTML</button>
          <button type="button" onClick={() => download('pdf')} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white">PDF</button>
          <Link to={`/matches/${id}/edit`} className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white">Editar placar</Link>
        </div>
      </FigmaPanel>
    </div>
  );
}

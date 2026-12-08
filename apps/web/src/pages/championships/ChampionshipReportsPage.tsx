import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, Table2 } from 'lucide-react';
import { FigmaPanel, FigmaFormField, FigmaSelect, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import { getAuthToken } from '@/utils/auth';

type ExportFormat = 'pdf' | 'csv' | 'txt' | 'html';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function fetchReportBlob(championshipId: string, roundNumber: number, format: ExportFormat) {
  const base = import.meta.env.VITE_API_URL || '/api';
  const token = getAuthToken();
  const params = new URLSearchParams({
    championshipId,
    roundNumber: String(roundNumber),
    format,
  });
  const res = await fetch(`${base}/reports/round?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Falha ao gerar relatório');
  return res.blob();
}

export default function ChampionshipReportsPage() {
  const { id: championshipId = '' } = useParams();
  const [roundNumber, setRoundNumber] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: roundRows, isLoading } = useQuery({
    queryKey: ['rounds', championshipId],
    queryFn: () =>
      api
        .get<{ number: number; name?: string }[]>('/rounds', { params: { championshipId } })
        .then((r) => r.data),
    enabled: Boolean(championshipId),
  });

  const rounds = useMemo(() => roundRows ?? [], [roundRows]);

  useEffect(() => {
    if (rounds.length && !roundNumber) setRoundNumber(String(rounds[0].number));
  }, [rounds, roundNumber]);

  const exportReport = async (format: ExportFormat) => {
    if (!championshipId || !roundNumber) return;
    setBusy(format);
    setError(null);
    try {
      const blob = await fetchReportBlob(championshipId, Number(roundNumber), format);
      if (format === 'pdf' || format === 'html') {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      } else {
        triggerDownload(blob, `rodada-${roundNumber}.${format === 'csv' ? 'csv' : 'txt'}`);
      }
    } catch {
      setError('Não foi possível gerar o relatório.');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <LoadingState message="Carregando rodadas..." />;

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl font-semibold text-white">Relatórios e súmulas</h2>
      <p className="mb-6 font-display text-sm text-white/60">Exporte a rodada deste torneio em PDF, Excel, texto ou HTML.</p>
      {error && <FigmaErrorBanner message={error} />}
      <FigmaPanel className="max-w-xl space-y-4">
        <FigmaFormField label="Rodada">
          <FigmaSelect value={roundNumber} onChange={(e) => setRoundNumber(e.target.value)}>
            <option value="">Selecione...</option>
            {rounds.map((r) => (
              <option key={r.number} value={r.number}>
                {r.name || `Rodada ${r.number}`}
              </option>
            ))}
          </FigmaSelect>
        </FigmaFormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportReport('pdf')} className="liga-btn-primary inline-flex items-center justify-center gap-2 text-sm disabled:opacity-50">
            <Printer className="h-4 w-4" /> {busy === 'pdf' ? 'Gerando…' : 'PDF / Imprimir'}
          </button>
          <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportReport('csv')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            <Table2 className="h-4 w-4" /> {busy === 'csv' ? 'Gerando…' : 'Excel (CSV)'}
          </button>
          <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportReport('txt')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            <FileText className="h-4 w-4" /> {busy === 'txt' ? 'Gerando…' : 'Texto'}
          </button>
          <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportReport('html')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
            <Download className="h-4 w-4" /> {busy === 'html' ? 'Gerando…' : 'HTML'}
          </button>
        </div>
      </FigmaPanel>
    </div>
  );
}

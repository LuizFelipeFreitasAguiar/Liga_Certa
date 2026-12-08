import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, Table2 } from 'lucide-react';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaSelect,
  FigmaErrorBanner,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Championship } from '@/types';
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

export default function ReportsPage() {
  const [championshipId, setChampionshipId] = useState('');
  const [roundNumber, setRoundNumber] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data: championships, isLoading } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get<Championship[]>('/championships').then((r) => r.data),
  });

  const { data: roundRows } = useQuery({
    queryKey: ['rounds', championshipId],
    queryFn: () =>
      api
        .get<{ number: number; name?: string }[]>('/rounds', { params: { championshipId } })
        .then((r) => r.data),
    enabled: Boolean(championshipId),
  });

  const rounds = useMemo(() => {
    if (roundRows?.length) return roundRows.map((r) => r.number).sort((a, b) => a - b);
    return Array.from({ length: 20 }, (_, i) => i + 1);
  }, [roundRows]);

  const runExport = async (format: ExportFormat | 'print') => {
    if (!championshipId || !roundNumber) {
      setError('Selecione campeonato e rodada.');
      return;
    }
    setError(null);
    setBusy(format);
    try {
      const round = Number(roundNumber);
      if (format === 'print') {
        const blob = await fetchReportBlob(championshipId, round, 'html');
        const html = await blob.text();
        const win = window.open('', '_blank');
        if (!win) throw new Error('Pop-up bloqueado');
        win.document.write(html);
        win.document.close();
        win.focus();
        win.print();
        return;
      }
      const blob = await fetchReportBlob(championshipId, round, format);
      const ext = format === 'txt' ? 'txt' : format;
      triggerDownload(blob, `rodada-${round}.${ext}`);
    } catch {
      setError('Não foi possível gerar o relatório.');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <LoadingState message="Carregando..." />;

  const actions: { key: ExportFormat | 'print'; label: string; icon: typeof Download }[] = [
    { key: 'pdf', label: 'Exportar PDF', icon: Download },
    { key: 'print', label: 'Imprimir', icon: Printer },
    { key: 'csv', label: 'Excel (CSV)', icon: Table2 },
    { key: 'txt', label: 'Texto', icon: FileText },
    { key: 'html', label: 'HTML', icon: FileText },
  ];

  return (
    <div>
      <AppPageHeader
        title="Súmulas / Relatórios"
        description="Exporte ou imprima o boletim de uma rodada."
      />
      {error && <FigmaErrorBanner message={error} />}
      <FigmaPanel className="max-w-2xl">
        <div className="flex flex-col gap-6">
          <FigmaFormField label="Campeonato">
            <FigmaSelect
              value={championshipId}
              onChange={(e) => {
                setChampionshipId(e.target.value);
                setRoundNumber('');
              }}
            >
              <option value="">Selecione...</option>
              {championships?.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Rodada">
            <FigmaSelect
              value={roundNumber}
              onChange={(e) => setRoundNumber(e.target.value)}
              disabled={!championshipId}
            >
              <option value="">Selecione...</option>
              {rounds.map((n) => (
                <option key={n} value={n}>Rodada {n}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <div className="flex flex-col gap-3">
            {actions.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                disabled={!!busy}
                onClick={() => runExport(key)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-liga-blue px-5 py-3 font-display text-sm font-semibold text-white transition hover:bg-liga-blue/90 disabled:opacity-60 sm:w-auto"
              >
                <Icon className="h-4 w-4" />
                {busy === key ? 'Gerando...' : label}
              </button>
            ))}
          </div>
        </div>
      </FigmaPanel>
    </div>
  );
}

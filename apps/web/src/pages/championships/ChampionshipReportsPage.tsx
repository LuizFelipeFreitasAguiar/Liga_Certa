import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, Table2 } from 'lucide-react';
import { FigmaPanel, FigmaFormField, FigmaSelect, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import { getAuthToken } from '@/utils/auth';
import type { Team } from '@/types';

type ExportFormat = 'pdf' | 'csv' | 'txt' | 'html' | 'xlsx';

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

async function fetchRoundBlob(championshipId: string, roundNumber: number, format: ExportFormat) {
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

async function fetchAthletesReport(
  championshipId: string,
  opts: { format: string; type?: string; teamId?: string; status?: string },
) {
  const base = import.meta.env.VITE_API_URL || '/api';
  const token = getAuthToken();
  const params = new URLSearchParams({ format: opts.format });
  if (opts.type) params.set('type', opts.type);
  if (opts.teamId) params.set('teamId', opts.teamId);
  if (opts.status) params.set('status', opts.status);
  const res = await fetch(`${base}/championships/${championshipId}/reports/athletes?${params}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Falha ao gerar relatório de atletas');
  return res;
}

async function fetchExecutionReport(championshipId: string, format: string) {
  const base = import.meta.env.VITE_API_URL || '/api';
  const token = getAuthToken();
  const res = await fetch(
    `${base}/championships/${championshipId}/reports/execution?format=${encodeURIComponent(format)}`,
    { headers: token ? { Authorization: `Bearer ${token}` } : {} },
  );
  if (!res.ok) throw new Error('Falha ao gerar prestação de contas');
  return res;
}

export default function ChampionshipReportsPage() {
  const { id: championshipId = '' } = useParams();
  const [roundNumber, setRoundNumber] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [teamId, setTeamId] = useState('');
  const [reportType, setReportType] = useState('general');
  const [status, setStatus] = useState('');

  const { data: roundRows, isLoading } = useQuery({
    queryKey: ['rounds', championshipId],
    queryFn: () =>
      api
        .get<{ number: number; name?: string }[]>('/rounds', { params: { championshipId } })
        .then((r) => r.data),
    enabled: Boolean(championshipId),
  });

  const { data: teams } = useQuery({
    queryKey: ['teams', championshipId],
    queryFn: () =>
      api.get<Team[]>('/teams', { params: { championshipId } }).then((r) => r.data),
    enabled: Boolean(championshipId),
  });

  const rounds = useMemo(() => roundRows ?? [], [roundRows]);

  useEffect(() => {
    if (rounds.length && !roundNumber) setRoundNumber(String(rounds[0].number));
  }, [rounds, roundNumber]);

  const exportRound = async (format: ExportFormat) => {
    if (!championshipId || !roundNumber) return;
    setBusy(`round-${format}`);
    setError(null);
    try {
      const blob = await fetchRoundBlob(championshipId, Number(roundNumber), format);
      if (format === 'pdf' || format === 'html') {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      } else {
        triggerDownload(blob, `rodada-${roundNumber}.${format === 'csv' ? 'csv' : 'txt'}`);
      }
    } catch {
      setError('Não foi possível gerar o relatório da rodada.');
    } finally {
      setBusy(null);
    }
  };

  const exportAthletes = async (format: 'csv' | 'xlsx' | 'pdf') => {
    if (!championshipId) return;
    setBusy(`ath-${format}`);
    setError(null);
    try {
      const res = await fetchAthletesReport(championshipId, {
        format,
        type: reportType,
        teamId: teamId || undefined,
        status: status || undefined,
      });
      const blob = await res.blob();
      if (format === 'pdf') {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      } else {
        triggerDownload(blob, `atletas-${reportType}.${format === 'xlsx' ? 'csv' : 'csv'}`);
      }
    } catch {
      setError('Não foi possível exportar a relação de atletas.');
    } finally {
      setBusy(null);
    }
  };

  const exportExecution = async (format: 'csv' | 'pdf') => {
    if (!championshipId) return;
    setBusy(`exec-${format}`);
    setError(null);
    try {
      const res = await fetchExecutionReport(championshipId, format);
      const blob = await res.blob();
      if (format === 'pdf') {
        window.open(URL.createObjectURL(blob), '_blank');
      } else {
        triggerDownload(blob, `prestacao-contas.csv`);
      }
    } catch {
      setError('Não foi possível gerar o relatório consolidado.');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <LoadingState message="Carregando rodadas..." />;

  return (
    <div className="space-y-8">
      <div>
        <h2 className="mb-2 font-display text-2xl font-semibold text-white">Prestação de contas</h2>
        <p className="mb-4 font-display text-sm text-white/60">
          Relação nominal de atletas, autorizações e consolidado para o instituto (ICSM). Dados pessoais só para perfis autorizados.
        </p>
        {error && <FigmaErrorBanner message={error} />}
        <FigmaPanel className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <FigmaFormField label="Tipo de relatório">
              <FigmaSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="general">Relação geral</option>
                <option value="approved">Aprovadas</option>
                <option value="pending">Pendentes</option>
                <option value="incomplete">Documentação incompleta</option>
                <option value="consents">Autorizações assinadas</option>
              </FigmaSelect>
            </FigmaFormField>
            <FigmaFormField label="Equipe (opcional)">
              <FigmaSelect value={teamId} onChange={(e) => setTeamId(e.target.value)}>
                <option value="">Todas</option>
                {(teams || []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </FigmaSelect>
            </FigmaFormField>
            <FigmaFormField label="Situação">
              <FigmaSelect value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="">Todas</option>
                <option value="PENDING">Pendente</option>
                <option value="APPROVED">Aprovada</option>
                <option value="REJECTED">Rejeitada</option>
                <option value="INCOMPLETE">Incompleta</option>
              </FigmaSelect>
            </FigmaFormField>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <button
              type="button"
              disabled={!!busy}
              onClick={() => exportAthletes('xlsx')}
              className="liga-btn-primary inline-flex items-center justify-center gap-2 text-sm disabled:opacity-50"
            >
              <Table2 className="h-4 w-4" /> {busy === 'ath-xlsx' ? 'Gerando…' : 'Excel / CSV'}
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => exportAthletes('csv')}
              className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Download className="h-4 w-4" /> {busy === 'ath-csv' ? 'Gerando…' : 'CSV'}
            </button>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => exportAthletes('pdf')}
              className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2"
            >
              <Printer className="h-4 w-4" /> {busy === 'ath-pdf' ? 'Gerando…' : 'PDF'}
            </button>
          </div>
          <div className="border-t border-white/10 pt-4">
            <p className="mb-3 text-sm text-white/70">Relatório consolidado de execução do projeto</p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={!!busy}
                onClick={() => exportExecution('csv')}
                className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50"
              >
                {busy === 'exec-csv' ? 'Gerando…' : 'Consolidado Excel/CSV'}
              </button>
              <button
                type="button"
                disabled={!!busy}
                onClick={() => exportExecution('pdf')}
                className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50"
              >
                {busy === 'exec-pdf' ? 'Gerando…' : 'Consolidado PDF'}
              </button>
            </div>
          </div>
        </FigmaPanel>
      </div>

      <div>
        <h2 className="mb-2 font-display text-2xl font-semibold text-white">Súmulas por rodada</h2>
        <p className="mb-6 font-display text-sm text-white/60">Exporte a rodada deste torneio em PDF, Excel, texto ou HTML.</p>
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
            <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportRound('pdf')} className="liga-btn-primary inline-flex items-center justify-center gap-2 text-sm disabled:opacity-50">
              <Printer className="h-4 w-4" /> {busy === 'round-pdf' ? 'Gerando…' : 'PDF / Imprimir'}
            </button>
            <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportRound('csv')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
              <Table2 className="h-4 w-4" /> {busy === 'round-csv' ? 'Gerando…' : 'Excel (CSV)'}
            </button>
            <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportRound('txt')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
              <FileText className="h-4 w-4" /> {busy === 'round-txt' ? 'Gerando…' : 'Texto'}
            </button>
            <button type="button" disabled={!roundNumber || !!busy} onClick={() => exportRound('html')} className="rounded-xl border border-white/20 px-4 py-3 font-display text-sm text-white hover:bg-white/10 disabled:opacity-50 inline-flex items-center justify-center gap-2">
              <Download className="h-4 w-4" /> {busy === 'round-html' ? 'Gerando…' : 'HTML'}
            </button>
          </div>
        </FigmaPanel>
      </div>
    </div>
  );
}

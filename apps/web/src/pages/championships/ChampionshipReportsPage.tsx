import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, FileText, Printer, Table2, Users, ClipboardCheck, CalendarDays } from 'lucide-react';
import { FigmaPanel, FigmaFormField, FigmaSelect, FigmaErrorBanner } from '@/components/layout/FigmaAppUI';
import { FormSection } from '@/components/FormSection';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import { getAuthToken } from '@/utils/auth';
import type { Team } from '@/types';
import { cn } from '@/utils/cn';

type ExportFormat = 'pdf' | 'csv' | 'txt' | 'html' | 'xlsx';
type ReportHub = 'athletes' | 'execution' | 'rounds';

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
  const [hub, setHub] = useState<ReportHub>('athletes');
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
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId } }).then((r) => r.data),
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
        window.open(URL.createObjectURL(blob), '_blank');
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
        window.open(URL.createObjectURL(blob), '_blank');
      } else {
        triggerDownload(blob, `atletas-${reportType}.csv`);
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
      if (format === 'pdf') window.open(URL.createObjectURL(blob), '_blank');
      else triggerDownload(blob, `prestacao-contas.csv`);
    } catch {
      setError('Não foi possível gerar o relatório consolidado.');
    } finally {
      setBusy(null);
    }
  };

  if (isLoading) return <LoadingState message="Carregando relatórios..." />;

  const hubs: Array<{ id: ReportHub; label: string; desc: string; icon: typeof Users }> = [
    { id: 'athletes', label: 'Atletas', desc: 'Por equipe, categoria e situação', icon: Users },
    { id: 'execution', label: 'Prestação de contas', desc: 'Consolidado do projeto', icon: ClipboardCheck },
    { id: 'rounds', label: 'Súmulas / rodadas', desc: 'Exportação por rodada', icon: CalendarDays },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Central de relatórios</h2>
        <p className="mt-1 font-display text-sm text-white/55">
          Escolha a finalidade, aplique filtros e exporte no formato desejado.
        </p>
      </div>

      {error && <FigmaErrorBanner message={error} />}

      <div className="grid gap-3 sm:grid-cols-3">
        {hubs.map(({ id, label, desc, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setHub(id)}
            className={cn(
              'rounded-2xl border p-4 text-left transition',
              hub === id
                ? 'border-liga-blue bg-liga-blue/15 ring-1 ring-liga-blue/40'
                : 'border-white/10 bg-white/5 hover:border-white/25',
            )}
          >
            <Icon className="mb-2 h-5 w-5 text-liga-blue" />
            <p className="font-display font-semibold text-white">{label}</p>
            <p className="mt-1 font-display text-xs text-white/50">{desc}</p>
          </button>
        ))}
      </div>

      {hub === 'athletes' && (
        <FormSection title="Atletas por equipe / situação" description="Passo a passo: filtros → formato → baixar.">
          <div className="grid gap-4 sm:grid-cols-3">
            <FigmaFormField label="Tipo">
              <FigmaSelect value={reportType} onChange={(e) => setReportType(e.target.value)}>
                <option value="general">Relação geral</option>
                <option value="approved">Aprovadas</option>
                <option value="pending">Pendentes</option>
                <option value="incomplete">Documentação incompleta</option>
                <option value="consents">Autorizações assinadas</option>
              </FigmaSelect>
            </FigmaFormField>
            <FigmaFormField label="Equipe">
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
            <ExportBtn busy={busy === 'ath-xlsx'} disabled={!!busy} onClick={() => exportAthletes('xlsx')} icon={Table2} label="Excel / CSV" primary />
            <ExportBtn busy={busy === 'ath-csv'} disabled={!!busy} onClick={() => exportAthletes('csv')} icon={Download} label="CSV" />
            <ExportBtn busy={busy === 'ath-pdf'} disabled={!!busy} onClick={() => exportAthletes('pdf')} icon={Printer} label="PDF" />
          </div>
        </FormSection>
      )}

      {hub === 'execution' && (
        <FormSection title="Prestação de contas" description="Consolidado de execução para o instituto.">
          <div className="flex flex-wrap gap-3">
            <ExportBtn busy={busy === 'exec-csv'} disabled={!!busy} onClick={() => exportExecution('csv')} icon={Table2} label="Consolidado Excel/CSV" primary />
            <ExportBtn busy={busy === 'exec-pdf'} disabled={!!busy} onClick={() => exportExecution('pdf')} icon={Printer} label="Consolidado PDF" />
          </div>
        </FormSection>
      )}

      {hub === 'rounds' && (
        <FormSection title="Súmulas por rodada">
          <FigmaPanel className="max-w-xl space-y-4 border border-white/10 bg-transparent p-0 sm:p-0">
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
              <ExportBtn busy={busy === 'round-pdf'} disabled={!roundNumber || !!busy} onClick={() => exportRound('pdf')} icon={Printer} label="PDF" primary />
              <ExportBtn busy={busy === 'round-csv'} disabled={!roundNumber || !!busy} onClick={() => exportRound('csv')} icon={Table2} label="Excel (CSV)" />
              <ExportBtn busy={busy === 'round-txt'} disabled={!roundNumber || !!busy} onClick={() => exportRound('txt')} icon={FileText} label="Texto" />
              <ExportBtn busy={busy === 'round-html'} disabled={!roundNumber || !!busy} onClick={() => exportRound('html')} icon={Download} label="HTML" />
            </div>
          </FigmaPanel>
        </FormSection>
      )}
    </div>
  );
}

function ExportBtn({
  label,
  icon: Icon,
  onClick,
  busy,
  disabled,
  primary,
}: {
  label: string;
  icon: typeof Download;
  onClick: () => void;
  busy?: boolean;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 font-display text-sm disabled:opacity-50',
        primary
          ? 'bg-liga-blue font-semibold text-white hover:bg-liga-blue/90'
          : 'border border-white/20 text-white hover:bg-white/10',
      )}
    >
      <Icon className="h-4 w-4" /> {busy ? 'Gerando…' : label}
    </button>
  );
}

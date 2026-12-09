import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Search, ScanLine, XCircle } from 'lucide-react';
import { FigmaPanel, FigmaInput, FigmaSelect } from '@/components/layout/FigmaAppUI';
import { FormSection } from '@/components/FormSection';
import { QrScanner } from '@/components/QrScanner';
import api from '@/api/client';
import type { Championship, Team } from '@/types';
import { todayIsoSaoPaulo, isoToBr, maskBrDateInput, brToIso } from '@/utils/dates';
import { extractQrToken } from '@/utils/qrToken';
import { cn } from '@/utils/cn';

type Ctx = { championshipId: string; championship: Championship };
type AthleteHit = {
  id: string;
  name: string;
  teamName: string;
  categoryName?: string;
  registrationNumber?: string;
  registrationStatus?: string;
  photoUrl?: string | null;
  alreadyPresentToday?: boolean;
};

type ScanStatus = 'ok' | 'already' | 'invalid' | null;

export default function ChampionshipAttendancePage() {
  const { championshipId, championship } = useOutletContext<Ctx>();
  const [dateBr, setDateBr] = useState(isoToBr(todayIsoSaoPaulo()));
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [teamFilter, setTeamFilter] = useState('');
  const [hits, setHits] = useState<AthleteHit[]>([]);
  const [focusAthlete, setFocusAthlete] = useState<AthleteHit | null>(null);
  const [scanStatus, setScanStatus] = useState<ScanStatus>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [searchKey, setSearchKey] = useState(0);
  const [searching, setSearching] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [autoCheckIn, setAutoCheckIn] = useState(true);
  const [manualOpen, setManualOpen] = useState(false);

  const dateIso = brToIso(dateBr) || todayIsoSaoPaulo();

  const { data: teams } = useQuery({
    queryKey: ['teams', championshipId],
    queryFn: () => api.get<Team[]>('/teams', { params: { championshipId } }).then((r) => r.data),
    enabled: !!championshipId,
  });

  const record = useMutation({
    mutationFn: (payload: { playerId?: string; token?: string }) =>
      api.post(`/championships/${championshipId}/attendance`, {
        ...payload,
        date: dateIso,
      }),
    onSuccess: (res) => {
      setScanStatus('ok');
      setStatusMessage(`Presença registrada: ${res.data.athleteName}`);
      setHits((list) =>
        list.map((a) => (a.id === res.data.playerId ? { ...a, alreadyPresentToday: true } : a)),
      );
      setFocusAthlete((prev) =>
        prev && prev.id === res.data.playerId ? { ...prev, alreadyPresentToday: true } : prev,
      );
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Não foi possível registrar.';
      setScanStatus('invalid');
      setStatusMessage(msg);
    },
  });

  const lookup = useCallback(
    async (opts: { token?: string; name?: string; registrationNumber?: string; fromScan?: boolean }) => {
      const cleanToken = opts.token ? extractQrToken(opts.token) : '';
      setStatusMessage('');
      setScanStatus(null);
      if (!cleanToken && !opts.name && !opts.registrationNumber) {
        setScanStatus('invalid');
        setStatusMessage('Informe o token do QR, nome ou número de inscrição.');
        return;
      }
      setSearching(true);
      setSearchKey((k) => k + 1);
      try {
        const res = await api.get<{ athletes: AthleteHit[] }>(
          `/championships/${championshipId}/attendance/lookup`,
          {
            params: {
              date: dateIso,
              token: cleanToken || undefined,
              name: opts.name || undefined,
              registrationNumber: opts.registrationNumber || undefined,
            },
          },
        );
        let athletes = res.data.athletes || [];
        if (teamFilter) {
          const teamName = teams?.find((t) => t.id === teamFilter)?.name;
          if (teamName) athletes = athletes.filter((a) => a.teamName === teamName);
        }
        setHits(athletes);

        if (!athletes.length) {
          setFocusAthlete(null);
          setScanStatus('invalid');
          setStatusMessage('QR Code inválido ou atleta não encontrado nesta competição.');
          return;
        }

        const athlete = athletes[0];
        setFocusAthlete(athlete);

        if (opts.fromScan && autoCheckIn && athletes.length === 1) {
          if (athlete.alreadyPresentToday) {
            setScanStatus('already');
            setStatusMessage(`${athlete.name} já possui presença neste dia.`);
          } else if (athlete.registrationStatus && athlete.registrationStatus !== 'APPROVED') {
            setScanStatus('invalid');
            setStatusMessage(`Atleta com inscrição ${athlete.registrationStatus}. Confira antes de registrar.`);
          } else {
            await record.mutateAsync({ playerId: athlete.id, token: cleanToken || undefined });
          }
        } else if (opts.fromScan) {
          setScanStatus(athlete.alreadyPresentToday ? 'already' : null);
          setStatusMessage(
            athlete.alreadyPresentToday
              ? `${athlete.name} já estava presente.`
              : `QR lido. Confirme o registro abaixo.`,
          );
        }
      } catch {
        setHits([]);
        setFocusAthlete(null);
        setScanStatus('invalid');
        setStatusMessage('Falha na leitura do QR/token.');
      } finally {
        setSearching(false);
      }
    },
    [autoCheckIn, championshipId, dateIso, record.mutateAsync, teamFilter, teams],
  );

  const onScan = useCallback(
    (scannedToken: string) => {
      setToken(scannedToken);
      setName('');
      setRegistrationNumber('');
      void lookup({ token: scannedToken, fromScan: true });
    },
    [lookup],
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-semibold text-white">Controle de presença</h2>
        <p className="mt-1 font-display text-sm text-white/55">
          Operação do dia · {championship?.name}. Ideal para uso no celular.
        </p>
      </div>

      <FormSection title="Contexto do dia" description="Defina data e filtros antes de iniciar a leitura.">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm text-white/70">
            Data (DD/MM/AAAA)
            <FigmaInput value={dateBr} onChange={(e) => setDateBr(maskBrDateInput(e.target.value))} />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Equipe (opcional)
            <FigmaSelect value={teamFilter} onChange={(e) => setTeamFilter(e.target.value)}>
              <option value="">Todas</option>
              {(teams || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </FigmaSelect>
          </label>
        </div>
      </FormSection>

      <FigmaPanel className="space-y-4">
        <div className="flex items-start gap-3">
          <ScanLine className="mt-1 h-5 w-5 shrink-0 text-liga-blue" />
          <div>
            <h3 className="font-display text-lg text-white">Leitura de QR Code</h3>
            <p className="mt-1 font-display text-sm text-white/55">
              Aponte a câmera para o comprovante. O token é preenchido automaticamente.
            </p>
          </div>
        </div>
        <QrScanner active={scannerOpen} onActiveChange={setScannerOpen} onScan={onScan} />
        <label className="flex items-center gap-2 font-display text-sm text-white/80">
          <input
            type="checkbox"
            checked={autoCheckIn}
            onChange={(e) => setAutoCheckIn(e.target.checked)}
            className="rounded border-white/30"
          />
          Registrar presença automaticamente ao ler o QR
        </label>
      </FigmaPanel>

      {focusAthlete && (
        <AthleteConfirmCard
          athlete={focusAthlete}
          status={scanStatus}
          message={statusMessage}
          busy={record.isPending}
          onConfirm={() => record.mutate({ playerId: focusAthlete.id })}
        />
      )}

      {!focusAthlete && scanStatus === 'invalid' && (
        <div className="rounded-2xl border border-red-400/40 bg-red-500/15 p-4 text-red-100">
          <div className="flex items-center gap-2 font-display font-semibold">
            <XCircle className="h-5 w-5" /> QR inválido
          </div>
          <p className="mt-1 font-display text-sm">{statusMessage}</p>
        </div>
      )}

      <div>
        <button
          type="button"
          onClick={() => setManualOpen((v) => !v)}
          className="font-display text-sm text-liga-blue hover:underline"
        >
          {manualOpen ? 'Ocultar busca manual' : 'Busca manual por token / nome / inscrição'}
        </button>
        {manualOpen && (
          <FormSection title="Busca manual" className="mt-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-sm text-white/70">
                Token do QR
                <FigmaInput
                  value={token}
                  placeholder="Cole o token ou o link do comprovante"
                  onChange={(e) => setToken(extractQrToken(e.target.value))}
                />
              </label>
              <label className="block space-y-1 text-sm text-white/70">
                Nº inscrição
                <FigmaInput value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} />
              </label>
              <label className="block space-y-1 text-sm text-white/70 sm:col-span-2">
                Nome
                <FigmaInput value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            </div>
            <button
              type="button"
              onClick={() => void lookup({ token, name, registrationNumber })}
              disabled={searching}
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-liga-blue px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
            >
              <Search className="h-4 w-4" /> {searching ? 'Buscando…' : 'Buscar'}
            </button>
          </FormSection>
        )}
      </div>

      {hits.length > 1 && (
        <div className="space-y-2">
          <p className="font-display text-sm text-white/50">Outros resultados</p>
          {hits.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => {
                setFocusAthlete(a);
                setScanStatus(a.alreadyPresentToday ? 'already' : null);
                setStatusMessage('');
              }}
              className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-left hover:bg-white/10"
            >
              <span className="font-display text-white">{a.name}</span>
              <span className="font-display text-xs text-white/50">{a.teamName}</span>
            </button>
          ))}
        </div>
      )}

      {!hits.length && searchKey > 0 && !searching && !focusAthlete && (
        <p className="text-sm text-white/50">Nenhum atleta encontrado.</p>
      )}
    </div>
  );
}

function AthleteConfirmCard({
  athlete,
  status,
  message,
  busy,
  onConfirm,
}: {
  athlete: AthleteHit;
  status: ScanStatus;
  message: string;
  busy: boolean;
  onConfirm: () => void;
}) {
  const tone =
    status === 'ok'
      ? 'border-emerald-400/40 bg-emerald-500/15'
      : status === 'already'
        ? 'border-amber-400/40 bg-amber-500/15'
        : status === 'invalid'
          ? 'border-red-400/40 bg-red-500/15'
          : 'border-white/15 bg-liga-panel/60';

  return (
    <div className={cn('rounded-2xl border p-5', tone)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {athlete.photoUrl ? (
          <img src={athlete.photoUrl} alt="" className="h-24 w-24 rounded-2xl object-cover ring-1 ring-white/20" />
        ) : (
          <div className="flex h-24 w-24 items-center justify-center rounded-2xl bg-white/10 font-display text-2xl text-white/50">
            {athlete.name.slice(0, 1)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="font-display text-xl font-semibold text-white">{athlete.name}</p>
          <p className="mt-1 font-display text-sm text-white/70">
            {athlete.teamName} · {athlete.categoryName || 'Sem categoria'}
          </p>
          <p className="mt-1 font-display text-xs text-white/50">
            Inscrição {athlete.registrationNumber || '—'} · {athlete.registrationStatus || '—'}
          </p>
          {message && (
            <p className="mt-2 flex items-center gap-2 font-display text-sm text-white">
              {status === 'ok' && <CheckCircle2 className="h-4 w-4 text-emerald-300" />}
              {status === 'already' && <AlertTriangle className="h-4 w-4 text-amber-300" />}
              {status === 'invalid' && <XCircle className="h-4 w-4 text-red-300" />}
              {message}
            </p>
          )}
        </div>
        {!athlete.alreadyPresentToday && status !== 'ok' && (
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="rounded-xl bg-emerald-600 px-4 py-2.5 font-display text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Registrando…' : 'Confirmar presença'}
          </button>
        )}
        {athlete.alreadyPresentToday && (
          <span className="inline-flex items-center gap-2 font-display text-sm text-amber-100">
            <AlertTriangle className="h-4 w-4" /> Já presente
          </span>
        )}
      </div>
    </div>
  );
}

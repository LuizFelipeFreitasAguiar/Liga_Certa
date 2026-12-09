import { useCallback, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Search, ScanLine } from 'lucide-react';
import { FigmaPanel, FigmaInput, FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import { QrScanner } from '@/components/QrScanner';
import api from '@/api/client';
import type { Championship } from '@/types';
import { todayIsoSaoPaulo, isoToBr, maskBrDateInput, brToIso } from '@/utils/dates';
import { extractQrToken } from '@/utils/qrToken';

type Ctx = { championshipId: string; championship: Championship };
type AthleteHit = {
  id: string;
  name: string;
  teamName: string;
  categoryName?: string;
  registrationNumber?: string;
  registrationStatus?: string;
  alreadyPresentToday?: boolean;
};

export default function ChampionshipAttendancePage() {
  const { championshipId } = useOutletContext<Ctx>();
  const [dateBr, setDateBr] = useState(isoToBr(todayIsoSaoPaulo()));
  const [token, setToken] = useState('');
  const [name, setName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [hits, setHits] = useState<AthleteHit[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchKey, setSearchKey] = useState(0);
  const [searching, setSearching] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [autoCheckIn, setAutoCheckIn] = useState(true);

  const dateIso = brToIso(dateBr) || todayIsoSaoPaulo();

  const record = useMutation({
    mutationFn: (payload: { playerId?: string; token?: string }) =>
      api.post(`/championships/${championshipId}/attendance`, {
        ...payload,
        date: dateIso,
      }),
    onSuccess: (res) => {
      setError('');
      setSuccess(`Presença registrada: ${res.data.athleteName}`);
      setHits((list) =>
        list.map((a) => (a.id === res.data.playerId ? { ...a, alreadyPresentToday: true } : a)),
      );
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string; code?: string } } })?.response?.data?.message ||
        'Não foi possível registrar.';
      setSuccess('');
      setError(msg);
    },
  });

  const lookup = useCallback(
    async (opts: { token?: string; name?: string; registrationNumber?: string; fromScan?: boolean }) => {
      const cleanToken = opts.token ? extractQrToken(opts.token) : '';
      setError('');
      if (!cleanToken && !opts.name && !opts.registrationNumber) {
        setError('Informe o token do QR, nome ou número de inscrição.');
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
        const athletes = res.data.athletes || [];
        setHits(athletes);

        if (!athletes.length) {
          setError('Nenhum atleta encontrado para este QR/token.');
          return;
        }

        if (opts.fromScan && autoCheckIn && athletes.length === 1) {
          const athlete = athletes[0];
          if (athlete.alreadyPresentToday) {
            setSuccess(`${athlete.name} já estava presente neste dia.`);
          } else {
            await record.mutateAsync({ playerId: athlete.id, token: cleanToken || undefined });
          }
        } else if (opts.fromScan) {
          setSuccess(`QR lido. ${athletes.length} atleta(s) encontrado(s).`);
        }
      } catch {
        setError('Falha na busca do QR/token.');
        setHits([]);
      } finally {
        setSearching(false);
      }
    },
    [autoCheckIn, championshipId, dateIso, record.mutateAsync],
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
    <div className="space-y-6">
      {error && <FigmaErrorBanner message={error} />}
      {success && <FigmaSuccessBanner message={success} />}

      <FigmaPanel className="space-y-4">
        <div className="flex items-start gap-3">
          <ScanLine className="mt-1 h-5 w-5 shrink-0 text-liga-blue" />
          <div>
            <h2 className="font-display text-xl text-white">Leitura de QR Code</h2>
            <p className="mt-1 font-display text-sm text-white/60">
              Escaneie o comprovante do atleta ou cole/digite o token manualmente.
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

      <FigmaPanel>
        <h2 className="mb-4 font-display text-xl text-white">Busca manual</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm text-white/70">
            Data (DD/MM/AAAA)
            <FigmaInput value={dateBr} onChange={(e) => setDateBr(maskBrDateInput(e.target.value))} />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Token do QR
            <FigmaInput
              value={token}
              placeholder="Cole o token ou o link do comprovante"
              onChange={(e) => setToken(extractQrToken(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void lookup({ token, name, registrationNumber });
                }
              }}
            />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Nº inscrição
            <FigmaInput
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void lookup({ token, name, registrationNumber });
                }
              }}
            />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Nome
            <FigmaInput
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void lookup({ token, name, registrationNumber });
                }
              }}
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void lookup({ token, name, registrationNumber })}
          disabled={searching}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-liga-blue px-4 py-2.5 text-sm font-medium text-white disabled:opacity-60"
        >
          <Search className="h-4 w-4" /> {searching ? 'Buscando…' : 'Buscar'}
        </button>
      </FigmaPanel>

      <div className="space-y-3">
        {hits.map((a) => (
          <div
            key={a.id}
            className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <p className="font-display text-lg text-white">{a.name}</p>
              <p className="text-sm text-white/60">
                {a.teamName} · {a.categoryName || '—'} · {a.registrationNumber} · {a.registrationStatus}
              </p>
            </div>
            {a.alreadyPresentToday ? (
              <span className="inline-flex items-center gap-2 text-emerald-300">
                <CheckCircle2 className="h-5 w-5" /> Já presente neste dia
              </span>
            ) : (
              <button
                type="button"
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white"
                disabled={record.isPending}
                onClick={() => record.mutate({ playerId: a.id })}
              >
                Registrar presença
              </button>
            )}
          </div>
        ))}
        {!hits.length && searchKey > 0 && !searching && (
          <p className="text-sm text-white/50">Nenhum atleta encontrado.</p>
        )}
      </div>
    </div>
  );
}

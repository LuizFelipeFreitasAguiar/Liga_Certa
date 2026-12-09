import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Search } from 'lucide-react';
import { FigmaPanel, FigmaInput, FigmaErrorBanner, FigmaSuccessBanner } from '@/components/layout/FigmaAppUI';
import api from '@/api/client';
import type { Championship } from '@/types';
import { todayIsoSaoPaulo, isoToBr, maskBrDateInput, brToIso } from '@/utils/dates';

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

  const dateIso = brToIso(dateBr) || todayIsoSaoPaulo();

  const [searching, setSearching] = useState(false);

  const record = useMutation({
    mutationFn: (playerId: string) =>
      api.post(`/championships/${championshipId}/attendance`, { playerId, date: dateIso }),
    onSuccess: (res) => {
      setError('');
      setSuccess(`Presença registrada: ${res.data.athleteName}`);
      setHits((list) =>
        list.map((a) => (a.id === res.data.playerId ? { ...a, alreadyPresentToday: true } : a)),
      );
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Não foi possível registrar.';
      setSuccess('');
      setError(msg);
    },
  });

  const runSearch = async () => {
    setError('');
    setSuccess('');
    if (!token && !name && !registrationNumber) {
      setError('Informe QR/token, nome ou número de inscrição.');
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
            token: token || undefined,
            name: name || undefined,
            registrationNumber: registrationNumber || undefined,
          },
        },
      );
      setHits(res.data.athletes || []);
    } catch {
      setError('Falha na busca.');
      setHits([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <FigmaErrorBanner message={error} />}
      {success && <FigmaSuccessBanner message={success} />}
      <FigmaPanel>
        <h2 className="mb-4 font-display text-xl text-white">Conferência / presença</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block space-y-1 text-sm text-white/70">
            Data (DD/MM/AAAA)
            <FigmaInput value={dateBr} onChange={(e) => setDateBr(maskBrDateInput(e.target.value))} />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Token do QR
            <FigmaInput
              value={token}
              placeholder="Cole o token ou escaneie"
              onChange={(e) => setToken(e.target.value.trim())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void runSearch();
                }
              }}
            />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Nº inscrição
            <FigmaInput value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} />
          </label>
          <label className="block space-y-1 text-sm text-white/70">
            Nome
            <FigmaInput value={name} onChange={(e) => setName(e.target.value)} />
          </label>
        </div>
        <button
          type="button"
          onClick={() => void runSearch()}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-liga-blue px-4 py-2.5 text-sm font-medium text-white"
        >
          <Search className="h-4 w-4" /> Buscar
        </button>
      </FigmaPanel>

      <div className="space-y-3">
        {hits.map((a) => (
          <div key={a.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-4 sm:flex-row sm:items-center sm:justify-between">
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
                onClick={() => record.mutate(a.id)}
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

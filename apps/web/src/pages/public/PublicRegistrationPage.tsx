import { useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2, Upload } from 'lucide-react';
import { brToIso, isoToBr, maskBrDateInput, ageOnReference } from '@/utils/dates';

const API = import.meta.env.VITE_API_URL || '/api';

type Category = { id: string; name: string; ageMin: number; ageMax: number; maxSlots?: number };
type AthleteForm = {
  name: string;
  birthDateBr: string;
  documentType: 'CPF' | 'RG';
  documentNumber: string;
  photoUrl: string;
  guardianName: string;
  guardianCpf: string;
  guardianPhone: string;
  guardianEmail: string;
};

const emptyAthlete = (): AthleteForm => ({
  name: '',
  birthDateBr: '',
  documentType: 'CPF',
  documentNumber: '',
  photoUrl: '',
  guardianName: '',
  guardianCpf: '',
  guardianPhone: '',
  guardianEmail: '',
});

async function uploadPublic(file: File, folder: string) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const res = await fetch(`${API}/public/upload`, { method: 'POST', body: fd });
  if (!res.ok) throw new Error('Falha no upload');
  return res.json() as Promise<{ url: string }>;
}

export default function PublicRegistrationPage() {
  const { id } = useParams();
  const [team, setTeam] = useState({
    name: '',
    shortName: '',
    shieldUrl: '',
    responsibleName: '',
    responsibleCpf: '',
    phone: '',
    email: '',
    city: '',
    categoryId: '',
  });
  const [athletes, setAthletes] = useState<AthleteForm[]>([emptyAthlete()]);
  const [acceptParticipation, setAcceptParticipation] = useState(false);
  const [acceptImageUse, setAcceptImageUse] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState<{
    athletes: { name: string; registrationNumber: string; qrToken: string }[];
  } | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['public-registration', id],
    queryFn: async () => {
      const res = await fetch(`${API}/public/championships/${id}/registration`);
      if (!res.ok) throw new Error('fail');
      return res.json();
    },
    enabled: !!id,
  });

  const ch = data?.championship;
  const categories: Category[] = data?.categories || [];
  const primary = ch?.primaryColor || '#1d4ed8';
  const refDate = (ch?.ageReferenceDate || ch?.startDate || '').toString().slice(0, 10);

  const style = useMemo(
    () =>
      ({
        '--tour-primary': primary,
        '--tour-secondary': ch?.secondaryColor || '#0f172a',
      }) as React.CSSProperties,
    [primary, ch?.secondaryColor],
  );

  const updateAthlete = (idx: number, patch: Partial<AthleteForm>) => {
    setAthletes((prev) => prev.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = {
        team: {
          ...team,
          categoryId: team.categoryId || undefined,
        },
        athletes: athletes.map((a) => {
          const birthDate = brToIso(a.birthDateBr);
          if (!birthDate) throw new Error(`Data inválida para ${a.name || 'atleta'}`);
          return {
            name: a.name,
            birthDate,
            documentType: a.documentType,
            documentNumber: a.documentNumber,
            photoUrl: a.photoUrl || undefined,
            guardianName: a.guardianName,
            guardianCpf: a.guardianCpf,
            guardianPhone: a.guardianPhone,
            guardianEmail: a.guardianEmail || undefined,
          };
        }),
        acceptParticipation,
        acceptImageUse,
      };
      const res = await fetch(`${API}/public/championships/${id}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.message || 'Falha na inscrição');
      setSuccess({ athletes: json.athletes });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar inscrição');
    } finally {
      setBusy(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Carregando inscrição...
      </div>
    );
  }
  if (isError || !ch) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
        Campeonato não encontrado.
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-slate-950 px-4 py-10 text-white" style={style}>
        <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-slate-900/80 p-6">
          <h1 className="font-display text-2xl font-semibold">Inscrição enviada</h1>
          <p className="mt-2 text-white/70">
            Guarde os comprovantes. A organização irá analisar a documentação.
          </p>
          <ul className="mt-6 space-y-3">
            {success.athletes.map((a) => (
              <li key={a.qrToken} className="rounded-xl border border-white/10 p-4">
                <p className="font-medium">{a.name}</p>
                <p className="text-sm text-white/60">Nº {a.registrationNumber}</p>
                <Link
                  to={`/comprovante/${a.qrToken}`}
                  className="mt-2 inline-block text-sm font-medium text-[var(--tour-primary)] underline"
                >
                  Abrir comprovante
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-white" style={style}>
      <div
        className="relative min-h-[220px] bg-cover bg-center"
        style={{
          backgroundImage: ch.bannerUrl
            ? `linear-gradient(180deg,rgba(2,6,23,.45),rgba(2,6,23,.92)),url(${ch.bannerUrl})`
            : `linear-gradient(135deg,var(--tour-secondary),var(--tour-primary))`,
        }}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-10 sm:px-6">
          {ch.logoUrl && (
            <img src={ch.logoUrl} alt="" className="h-16 w-16 rounded-xl object-contain bg-white/10 p-1" />
          )}
          <h1 className="font-display text-3xl font-bold sm:text-4xl">{ch.name}</h1>
          <p className="max-w-2xl text-white/80">{ch.description || 'Inscrição de equipes e atletas'}</p>
          <p className="text-sm text-white/60">
            Meta {data.stats.athleteGoal} atletas · {data.stats.athletes}/{data.stats.maxAthletes} inscritos ·{' '}
            {data.stats.teams}/{data.stats.maxTeams} equipes
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        {!data.registrationOpen && (
          <div className="mb-6 rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-amber-100">
            {data.closedReason || 'Inscrições encerradas.'}
          </div>
        )}
        {error && (
          <div className="mb-6 rounded-xl border border-red-400/40 bg-red-500/10 px-4 py-3 text-red-100">{error}</div>
        )}

        <form onSubmit={onSubmit} className="space-y-8">
          <section className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
            <h2 className="font-display text-xl font-semibold">Equipe</h2>
            <Field label="Nome da equipe">
              <input required className={inputCls} value={team.name} onChange={(e) => setTeam({ ...team, name: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Sigla">
                <input className={inputCls} maxLength={10} value={team.shortName} onChange={(e) => setTeam({ ...team, shortName: e.target.value })} />
              </Field>
              <Field label="Categoria pretendida">
                <select className={inputCls} value={team.categoryId} onChange={(e) => setTeam({ ...team, categoryId: e.target.value })}>
                  <option value="">Automática por idade</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.ageMin}–{c.ageMax})
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Escudo / logo (opcional)">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-white/70">
                <Upload className="h-4 w-4" />
                Enviar imagem
                <input
                  type="file"
                  accept="image/webp,image/png,image/jpeg"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      const up = await uploadPublic(f, 'teams');
                      setTeam((t) => ({ ...t, shieldUrl: up.url }));
                    } catch {
                      setError('Falha ao enviar logo da equipe');
                    }
                  }}
                />
              </label>
              {team.shieldUrl && <img src={team.shieldUrl} alt="" className="mt-2 h-12 w-12 object-contain" />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Responsável">
                <input required className={inputCls} value={team.responsibleName} onChange={(e) => setTeam({ ...team, responsibleName: e.target.value })} />
              </Field>
              <Field label="CPF do responsável">
                <input required className={inputCls} inputMode="numeric" value={team.responsibleCpf} onChange={(e) => setTeam({ ...team, responsibleCpf: e.target.value })} />
              </Field>
              <Field label="Telefone">
                <input required className={inputCls} value={team.phone} onChange={(e) => setTeam({ ...team, phone: e.target.value })} />
              </Field>
              <Field label="E-mail">
                <input required type="email" className={inputCls} value={team.email} onChange={(e) => setTeam({ ...team, email: e.target.value })} />
              </Field>
            </div>
            <Field label="Cidade">
              <input required className={inputCls} value={team.city} onChange={(e) => setTeam({ ...team, city: e.target.value })} />
            </Field>
          </section>

          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold">Atletas</h2>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-2 text-sm"
                onClick={() => setAthletes((a) => [...a, emptyAthlete()])}
              >
                <Plus className="h-4 w-4" /> Adicionar
              </button>
            </div>
            {athletes.map((a, idx) => {
              const birthIso = brToIso(a.birthDateBr);
              const age = birthIso && refDate ? ageOnReference(birthIso, refDate) : null;
              return (
                <div key={idx} className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-medium">Atleta {idx + 1}</p>
                    {athletes.length > 1 && (
                      <button type="button" onClick={() => setAthletes((list) => list.filter((_, i) => i !== idx))}>
                        <Trash2 className="h-4 w-4 text-red-300" />
                      </button>
                    )}
                  </div>
                  <Field label="Nome completo">
                    <input required className={inputCls} value={a.name} onChange={(e) => updateAthlete(idx, { name: e.target.value })} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Data de nascimento (DD/MM/AAAA)">
                      <input
                        required
                        className={inputCls}
                        placeholder="08/12/2012"
                        value={a.birthDateBr}
                        onChange={(e) => updateAthlete(idx, { birthDateBr: maskBrDateInput(e.target.value) })}
                      />
                      {age != null && (
                        <p className="mt-1 text-xs text-white/50">
                          Idade na referência ({isoToBr(refDate)}): {age} anos
                        </p>
                      )}
                    </Field>
                    <Field label="Documento">
                      <div className="flex gap-2">
                        <select
                          className={inputCls}
                          value={a.documentType}
                          onChange={(e) => updateAthlete(idx, { documentType: e.target.value as 'CPF' | 'RG' })}
                        >
                          <option value="CPF">CPF</option>
                          <option value="RG">RG</option>
                        </select>
                        <input
                          required
                          className={inputCls}
                          placeholder="Número"
                          value={a.documentNumber}
                          onChange={(e) => updateAthlete(idx, { documentNumber: e.target.value })}
                        />
                      </div>
                    </Field>
                  </div>
                  <Field label="Foto do atleta">
                    <input
                      type="file"
                      accept="image/webp,image/png,image/jpeg"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const up = await uploadPublic(f, 'athletes');
                          updateAthlete(idx, { photoUrl: up.url });
                        } catch {
                          setError('Falha ao enviar foto');
                        }
                      }}
                    />
                    {a.photoUrl && <img src={a.photoUrl} alt="" className="mt-2 h-16 w-16 rounded-lg object-cover" />}
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Responsável legal">
                      <input required className={inputCls} value={a.guardianName} onChange={(e) => updateAthlete(idx, { guardianName: e.target.value })} />
                    </Field>
                    <Field label="CPF do responsável">
                      <input required className={inputCls} value={a.guardianCpf} onChange={(e) => updateAthlete(idx, { guardianCpf: e.target.value })} />
                    </Field>
                    <Field label="Telefone">
                      <input required className={inputCls} value={a.guardianPhone} onChange={(e) => updateAthlete(idx, { guardianPhone: e.target.value })} />
                    </Field>
                    <Field label="E-mail (opcional)">
                      <input type="email" className={inputCls} value={a.guardianEmail} onChange={(e) => updateAthlete(idx, { guardianEmail: e.target.value })} />
                    </Field>
                  </div>
                </div>
              );
            })}
          </section>

          <section className="space-y-4 rounded-2xl border border-white/10 bg-white/5 p-5">
            <h2 className="font-display text-xl font-semibold">Autorizações (LGPD)</h2>
            <div className="max-h-40 overflow-y-auto rounded-lg bg-black/30 p-3 text-sm text-white/80 whitespace-pre-wrap">
              {ch.termsParticipation ||
                'Autorizo a participação do menor no campeonato, sob minha responsabilidade legal, no melhor interesse da criança/adolescente (LGPD art. 14).'}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={acceptParticipation} onChange={(e) => setAcceptParticipation(e.target.checked)} />
              Li e aceito a autorização de participação
            </label>
            <div className="max-h-40 overflow-y-auto rounded-lg bg-black/30 p-3 text-sm text-white/80 whitespace-pre-wrap">
              {ch.termsImageUse ||
                'Autorizo o uso de imagem do menor para divulgação e prestação de contas do projeto esportivo, conforme a LGPD.'}
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={acceptImageUse} onChange={(e) => setAcceptImageUse(e.target.checked)} />
              Li e aceito a autorização de uso de imagem
            </label>
          </section>

          <button
            type="submit"
            disabled={busy || !data.registrationOpen}
            className="w-full rounded-xl bg-[var(--tour-primary)] px-4 py-3 font-display font-semibold text-white disabled:opacity-50"
          >
            {busy ? 'Enviando...' : 'Concluir inscrição'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-white/70">{label}</span>
      {children}
    </label>
  );
}

const inputCls =
  'w-full rounded-xl border border-white/15 bg-slate-950/60 px-3 py-2.5 text-sm text-white outline-none focus:border-[var(--tour-primary)]';

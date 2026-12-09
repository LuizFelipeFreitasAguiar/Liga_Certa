import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaFormActions,
  FigmaErrorBanner,
  FigmaSuccessBanner,
} from '@/components/layout/FigmaAppUI';
import { LoadingState } from '@/design-system/components';
import api from '@/api/client';
import type { Championship, Category } from '@/types';
import { getAuthToken } from '@/utils/auth';
import { isoToBr, brToIso, maskBrDateInput } from '@/utils/dates';

type Ctx = { championship: Championship; championshipId: string };

async function uploadImage(file: File, folder: string) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const base = import.meta.env.VITE_API_URL || '/api';
  const token = getAuthToken();
  const res = await fetch(`${base}/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  if (!res.ok) throw new Error('Upload falhou');
  return res.json() as Promise<{ url: string }>;
}

export default function ChampionshipYouthConfigPage() {
  const { championshipId } = useOutletContext<Ctx>();
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [form, setForm] = useState({
    description: '',
    location: '',
    regulation: '',
    logoUrl: '',
    bannerUrl: '',
    registrationStartBr: '',
    registrationEndBr: '',
    ageReferenceDateBr: '',
    maxTeams: 64,
    athleteGoal: 360,
    maxAthletes: 360,
    maxAthletesPerTeam: 20,
    ageMin: 9,
    ageMax: 15,
    termsParticipation: '',
    termsImageUse: '',
    termsVersion: 'v1',
    primaryColor: '#1d4ed8',
    secondaryColor: '#0f172a',
    registrationsOpen: false,
  });
  const [categories, setCategories] = useState<Array<Category & { _delete?: boolean }>>([]);

  const { data, isLoading } = useQuery({
    queryKey: ['championship', championshipId],
    queryFn: () => api.get<Championship>(`/championships/${championshipId}`).then((r) => r.data),
  });

  useEffect(() => {
    if (!data) return;
    setForm({
      description: data.description || '',
      location: data.location || '',
      regulation: data.regulation || '',
      logoUrl: data.logoUrl || '',
      bannerUrl: data.bannerUrl || '',
      registrationStartBr: isoToBr(data.registrationStart),
      registrationEndBr: isoToBr(data.registrationEnd),
      ageReferenceDateBr: isoToBr(data.ageReferenceDate),
      maxTeams: data.maxTeams ?? 64,
      athleteGoal: data.athleteGoal ?? 360,
      maxAthletes: data.maxAthletes ?? 360,
      maxAthletesPerTeam: data.maxAthletesPerTeam ?? 20,
      ageMin: data.ageMin ?? 9,
      ageMax: data.ageMax ?? 15,
      termsParticipation: data.termsParticipation || '',
      termsImageUse: data.termsImageUse || '',
      termsVersion: data.termsVersion || 'v1',
      primaryColor: data.primaryColor || '#1d4ed8',
      secondaryColor: data.secondaryColor || '#0f172a',
      registrationsOpen: Boolean(data.registrationsOpen),
    });
    setCategories(data.categories || []);
  }, [data]);

  const mutation = useMutation({
    mutationFn: () =>
      api.patch(`/championships/${championshipId}/youth-config`, {
        description: form.description,
        location: form.location,
        regulation: form.regulation,
        logoUrl: form.logoUrl || undefined,
        bannerUrl: form.bannerUrl || undefined,
        registrationStart: brToIso(form.registrationStartBr),
        registrationEnd: brToIso(form.registrationEndBr),
        ageReferenceDate: brToIso(form.ageReferenceDateBr),
        maxTeams: form.maxTeams,
        athleteGoal: form.athleteGoal,
        maxAthletes: form.maxAthletes,
        maxAthletesPerTeam: form.maxAthletesPerTeam,
        ageMin: form.ageMin,
        ageMax: form.ageMax,
        termsParticipation: form.termsParticipation,
        termsImageUse: form.termsImageUse,
        termsVersion: form.termsVersion,
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        registrationsOpen: form.registrationsOpen,
        categories: categories.map((c) => ({
          id: c.id?.startsWith('new-') ? undefined : c.id,
          name: c.name,
          ageMin: c.ageMin,
          ageMax: c.ageMax,
          maxSlots: c.maxSlots,
          _delete: c._delete,
        })),
      }),
    onSuccess: async () => {
      setOk('Configuração salva.');
      setError('');
      await qc.invalidateQueries({ queryKey: ['championship', championshipId] });
    },
    onError: () => {
      setOk('');
      setError('Não foi possível salvar.');
    },
  });

  if (isLoading) return <LoadingState message="Carregando..." className="text-white" />;

  const publicUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/inscricao/${championshipId}`
      : `/inscricao/${championshipId}`;

  return (
    <div className="space-y-6">
      {ok && <FigmaSuccessBanner message={ok} />}
      {error && <FigmaErrorBanner message={error} />}
      <FigmaPanel>
        <p className="mb-4 text-sm text-white/70">
          Página pública de inscrição:{' '}
          <a className="text-liga-blue underline" href={publicUrl} target="_blank" rel="noreferrer">
            {publicUrl}
          </a>
        </p>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            mutation.mutate();
          }}
        >
          <label className="flex items-center gap-2 text-sm text-white">
            <input
              type="checkbox"
              checked={form.registrationsOpen}
              onChange={(e) => setForm({ ...form, registrationsOpen: e.target.checked })}
            />
            Inscrições públicas abertas
          </label>
          <FigmaFormField label="Descrição">
            <textarea
              className="w-full rounded-xl border border-white/15 bg-liga-navy-deep/60 px-3 py-2 text-sm text-white"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FigmaFormField>
          <FigmaFormField label="Local">
            <FigmaInput value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          </FigmaFormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Logo">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const up = await uploadImage(f, 'championships');
                  setForm((s) => ({ ...s, logoUrl: up.url }));
                }}
              />
              {form.logoUrl && <img src={form.logoUrl} alt="" className="mt-2 h-12 object-contain" />}
            </FigmaFormField>
            <FigmaFormField label="Banner">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const up = await uploadImage(f, 'championships');
                  setForm((s) => ({ ...s, bannerUrl: up.url }));
                }}
              />
              {form.bannerUrl && <img src={form.bannerUrl} alt="" className="mt-2 h-12 w-full object-cover" />}
            </FigmaFormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FigmaFormField label="Início inscrições (DD/MM/AAAA)">
              <FigmaInput
                value={form.registrationStartBr}
                onChange={(e) => setForm({ ...form, registrationStartBr: maskBrDateInput(e.target.value) })}
              />
            </FigmaFormField>
            <FigmaFormField label="Fim inscrições (DD/MM/AAAA)">
              <FigmaInput
                value={form.registrationEndBr}
                onChange={(e) => setForm({ ...form, registrationEndBr: maskBrDateInput(e.target.value) })}
              />
            </FigmaFormField>
            <FigmaFormField label="Data referência idade">
              <FigmaInput
                value={form.ageReferenceDateBr}
                onChange={(e) => setForm({ ...form, ageReferenceDateBr: maskBrDateInput(e.target.value) })}
              />
            </FigmaFormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <FigmaFormField label="Limite equipes">
              <FigmaInput type="number" value={form.maxTeams} onChange={(e) => setForm({ ...form, maxTeams: Number(e.target.value) })} />
            </FigmaFormField>
            <FigmaFormField label="Meta atletas">
              <FigmaInput type="number" value={form.athleteGoal} onChange={(e) => setForm({ ...form, athleteGoal: Number(e.target.value) })} />
            </FigmaFormField>
            <FigmaFormField label="Limite vagas atletas">
              <FigmaInput type="number" value={form.maxAthletes} onChange={(e) => setForm({ ...form, maxAthletes: Number(e.target.value) })} />
            </FigmaFormField>
            <FigmaFormField label="Máx. por equipe">
              <FigmaInput
                type="number"
                value={form.maxAthletesPerTeam}
                onChange={(e) => setForm({ ...form, maxAthletesPerTeam: Number(e.target.value) })}
              />
            </FigmaFormField>
            <FigmaFormField label="Idade mín.">
              <FigmaInput type="number" value={form.ageMin} onChange={(e) => setForm({ ...form, ageMin: Number(e.target.value) })} />
            </FigmaFormField>
            <FigmaFormField label="Idade máx.">
              <FigmaInput type="number" value={form.ageMax} onChange={(e) => setForm({ ...form, ageMax: Number(e.target.value) })} />
            </FigmaFormField>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FigmaFormField label="Cor primária">
              <FigmaInput value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} />
            </FigmaFormField>
            <FigmaFormField label="Cor secundária">
              <FigmaInput value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} />
            </FigmaFormField>
          </div>
          <FigmaFormField label="Termo de participação">
            <textarea
              className="w-full rounded-xl border border-white/15 bg-liga-navy-deep/60 px-3 py-2 text-sm text-white"
              rows={4}
              value={form.termsParticipation}
              onChange={(e) => setForm({ ...form, termsParticipation: e.target.value })}
            />
          </FigmaFormField>
          <FigmaFormField label="Termo de uso de imagem">
            <textarea
              className="w-full rounded-xl border border-white/15 bg-liga-navy-deep/60 px-3 py-2 text-sm text-white"
              rows={4}
              value={form.termsImageUse}
              onChange={(e) => setForm({ ...form, termsImageUse: e.target.value })}
            />
          </FigmaFormField>
          <FigmaFormField label="Versão dos termos">
            <FigmaInput value={form.termsVersion} onChange={(e) => setForm({ ...form, termsVersion: e.target.value })} />
          </FigmaFormField>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-display text-lg text-white">Categorias</h3>
              <button
                type="button"
                className="text-sm text-liga-blue"
                onClick={() =>
                  setCategories((c) => [
                    ...c,
                    { id: `new-${Date.now()}`, name: 'Nova', ageMin: form.ageMin, ageMax: form.ageMax },
                  ])
                }
              >
                + Categoria
              </button>
            </div>
            <div className="space-y-2">
              {categories
                .filter((c) => !c._delete)
                .map((cat) => (
                  <div key={cat.id} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <FigmaInput
                      value={cat.name}
                      onChange={(e) =>
                        setCategories((list) => list.map((x) => (x.id === cat.id ? { ...x, name: e.target.value } : x)))
                      }
                    />
                    <FigmaInput
                      type="number"
                      value={cat.ageMin}
                      onChange={(e) =>
                        setCategories((list) =>
                          list.map((x) => (x.id === cat.id ? { ...x, ageMin: Number(e.target.value) } : x)),
                        )
                      }
                    />
                    <FigmaInput
                      type="number"
                      value={cat.ageMax}
                      onChange={(e) =>
                        setCategories((list) =>
                          list.map((x) => (x.id === cat.id ? { ...x, ageMax: Number(e.target.value) } : x)),
                        )
                      }
                    />
                    <FigmaInput
                      type="number"
                      placeholder="Vagas"
                      value={cat.maxSlots ?? ''}
                      onChange={(e) =>
                        setCategories((list) =>
                          list.map((x) =>
                            x.id === cat.id
                              ? { ...x, maxSlots: e.target.value === '' ? null : Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="text-sm text-red-300"
                      onClick={() =>
                        setCategories((list) =>
                          cat.id.startsWith('new-')
                            ? list.filter((x) => x.id !== cat.id)
                            : list.map((x) => (x.id === cat.id ? { ...x, _delete: true } : x)),
                        )
                      }
                    >
                      Remover
                    </button>
                  </div>
                ))}
            </div>
          </div>

          <FigmaFormActions submitLabel="Salvar configuração" loading={mutation.isPending} onCancel={() => undefined} />
        </form>
      </FigmaPanel>
    </div>
  );
}

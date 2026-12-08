import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppPageHeader } from '@/layouts/AppLayout';
import {
  FigmaPanel,
  FigmaFormField,
  FigmaInput,
  FigmaSelect,
  FigmaFormActions,
  FigmaErrorBanner,
} from '@/components/layout/FigmaAppUI';
import api from '@/api/client';
import { getAuthToken } from '@/utils/auth';

const schema = z.object({
  name: z.string().min(2),
  shortName: z.string().min(2).max(5),
  championshipId: z.string().uuid('Selecione um campeonato'),
});

type FormData = z.infer<typeof schema>;

const MEDIA_BASE = import.meta.env.VITE_MEDIA_URL || 'http://localhost:8787';
const MEDIA_URL = MEDIA_BASE.endsWith('/upload') ? MEDIA_BASE : `${MEDIA_BASE.replace(/\/$/, '')}/upload`;

export default function CreateTeamPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const [shieldUrl, setShieldUrl] = useState<string | undefined>();
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const preselectedChampionship = searchParams.get('championshipId') || '';

  const { data: championships } = useQuery({
    queryKey: ['championships'],
    queryFn: () => api.get('/championships').then((r) => r.data),
  });

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { championshipId: preselectedChampionship },
  });

  const mutation = useMutation({
    mutationFn: (data: FormData) => api.post('/teams', { ...data, shieldUrl }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      navigate('/teams');
    },
  });

  const onFileChange = async (file: File | null) => {
    setUploadError(null);
    if (!file) {
      setPreview(null);
      setShieldUrl(undefined);
      return;
    }
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const token = getAuthToken();
      const res = await fetch(MEDIA_URL, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body,
      });
      if (!res.ok) throw new Error('upload failed');
      const json = await res.json();
      const url = json.url ?? json.shieldUrl ?? json.path;
      if (!url) throw new Error('missing url');
      setShieldUrl(url);
    } catch {
      setUploadError('Falha no upload do escudo. Tente novamente.');
      setShieldUrl(undefined);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <AppPageHeader title="Novo Time" description="Cadastre um novo time no campeonato." />
      {uploadError && <FigmaErrorBanner message={uploadError} />}
      <FigmaPanel className="max-w-2xl">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-6">
          <FigmaFormField label="Nome do time" error={errors.name?.message}>
            <FigmaInput placeholder="Nome completo do time" {...register('name')} />
          </FigmaFormField>
          <FigmaFormField label="Sigla" error={errors.shortName?.message}>
            <FigmaInput placeholder="ABC" maxLength={5} {...register('shortName')} />
          </FigmaFormField>
          <FigmaFormField label="Campeonato" error={errors.championshipId?.message}>
            <FigmaSelect {...register('championshipId')}>
              <option value="">Selecione o campeonato...</option>
              {championships?.map((c: { id: string; name: string }) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </FigmaSelect>
          </FigmaFormField>
          <FigmaFormField label="Escudo (logo)">
            <input
              type="file"
              accept="image/*"
              className="liga-input-dark file:mr-3 file:rounded-lg file:border-0 file:bg-liga-blue file:px-3 file:py-1.5 file:font-display file:text-sm file:font-semibold file:text-white"
              onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
            />
            {uploading && <p className="mt-2 font-display text-sm text-white/60">Enviando...</p>}
            {preview && (
              <div className="mt-4 flex items-center gap-4">
                <img src={preview} alt="Prévia do escudo" className="h-20 w-20 rounded-full object-cover ring-2 ring-white/20" />
                {shieldUrl && <p className="font-display text-xs text-white/50 truncate">{shieldUrl}</p>}
              </div>
            )}
          </FigmaFormField>
          <FigmaFormActions onCancel={() => navigate(-1)} submitLabel="Salvar time" loading={mutation.isPending || uploading} />
        </form>
      </FigmaPanel>
    </div>
  );
}

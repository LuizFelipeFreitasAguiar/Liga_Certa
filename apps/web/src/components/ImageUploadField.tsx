import { useId, useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, X } from 'lucide-react';
import { cn } from '@/utils/cn';
import { getAuthToken } from '@/utils/auth';

type Props = {
  label: string;
  value?: string | null;
  onChange: (url: string | null) => void;
  folder?: 'athletes' | 'teams' | 'championships' | 'logos' | 'matches';
  /** Usa endpoint público (inscrição sem login) */
  publicUpload?: boolean;
  hint?: string;
  round?: boolean;
  className?: string;
  error?: string;
};

const API = import.meta.env.VITE_API_URL || '/api';

async function uploadFile(file: File, folder: string, publicUpload: boolean) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('folder', folder);
  const token = getAuthToken();
  const endpoint = publicUpload ? `${API}/public/upload` : `${API}/upload`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: !publicUpload && token ? { Authorization: `Bearer ${token}` } : {},
    body: fd,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || 'Falha no upload');
  }
  return res.json() as Promise<{ url: string }>;
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder = 'athletes',
  publicUpload = false,
  hint = 'WebP, PNG ou JPEG · até 3 MB',
  round = false,
  className,
  error,
}: Props) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState('');

  const shown = preview || value || null;

  const onPick = async (file: File | null) => {
    setLocalError('');
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLocalError('Selecione uma imagem.');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      setLocalError('Arquivo maior que 3 MB.');
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    setBusy(true);
    try {
      const up = await uploadFile(file, folder, publicUpload);
      onChange(up.url);
    } catch (e) {
      setLocalError(e instanceof Error ? e.message : 'Falha no upload');
      setPreview(null);
      onChange(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      <p className="font-display text-sm text-white/70">{label}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div
          className={cn(
            'relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden border border-dashed border-white/25 bg-liga-navy-deep/50',
            round ? 'rounded-full' : 'rounded-2xl',
          )}
        >
          {shown ? (
            <img src={shown} alt="" className={cn('h-full w-full object-cover', round ? 'rounded-full' : 'rounded-2xl')} />
          ) : (
            <Camera className="h-7 w-7 text-white/35" />
          )}
          {busy && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/50">
              <Loader2 className="h-6 w-6 animate-spin text-white" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <label
              htmlFor={inputId}
              className={cn(
                'inline-flex cursor-pointer items-center gap-2 rounded-xl bg-liga-blue px-4 py-2.5 font-display text-sm font-semibold text-white transition hover:bg-liga-blue/90',
                busy && 'pointer-events-none opacity-60',
              )}
            >
              <ImagePlus className="h-4 w-4" />
              {shown ? 'Trocar imagem' : 'Escolher imagem'}
            </label>
            {shown && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setPreview(null);
                  onChange(null);
                  if (inputRef.current) inputRef.current.value = '';
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 px-3 py-2.5 font-display text-sm text-white/80 hover:bg-white/10"
              >
                <X className="h-4 w-4" /> Remover
              </button>
            )}
          </div>
          <p className="font-display text-xs text-white/45">{hint}</p>
          {(error || localError) && (
            <p className="font-display text-xs text-red-300">{error || localError}</p>
          )}
        </div>
      </div>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/webp,image/png,image/jpeg"
        className="sr-only"
        onChange={(e) => void onPick(e.target.files?.[0] ?? null)}
      />
    </div>
  );
}

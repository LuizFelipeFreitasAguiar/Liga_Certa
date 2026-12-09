import { useEffect, useId, useRef, useState } from 'react';
import { Camera, CameraOff, Flashlight } from 'lucide-react';
import { Html5Qrcode, type Html5QrcodeCameraScanConfig } from 'html5-qrcode';
import { extractQrToken } from '@/utils/qrToken';

type Props = {
  onScan: (token: string, raw: string) => void;
  active: boolean;
  onActiveChange: (active: boolean) => void;
};

export function QrScanner({ onScan, active, onActiveChange }: Props) {
  const reactId = useId().replace(/:/g, '');
  const elementId = `qr-reader-${reactId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastRef = useRef('');
  const onScanRef = useRef(onScan);
  const onActiveChangeRef = useRef(onActiveChange);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  onScanRef.current = onScan;
  onActiveChangeRef.current = onActiveChange;

  useEffect(() => {
    let cancelled = false;

    const stop = async () => {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;
      try {
        if (scanner.isScanning) await scanner.stop();
      } catch {
        /* ignore */
      }
      try {
        scanner.clear();
      } catch {
        /* ignore */
      }
    };

    const start = async () => {
      setError('');
      setStarting(true);
      await stop();
      if (cancelled) return;
      try {
        const scanner = new Html5Qrcode(elementId, { verbose: false });
        scannerRef.current = scanner;
        const config: Html5QrcodeCameraScanConfig = {
          fps: 10,
          qrbox: { width: 240, height: 240 },
          aspectRatio: 1,
        };
        await scanner.start(
          { facingMode: 'environment' },
          config,
          (decoded) => {
            const token = extractQrToken(decoded);
            if (!token) return;
            if (lastRef.current === token) return;
            lastRef.current = token;
            onScanRef.current(token, decoded);
            window.setTimeout(() => {
              if (lastRef.current === token) lastRef.current = '';
            }, 2500);
          },
          () => undefined,
        );
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível abrir a câmera. Use o campo de token.';
        setError(msg);
        onActiveChangeRef.current(false);
      } finally {
        if (!cancelled) setStarting(false);
      }
    };

    if (active) void start();
    else void stop();

    return () => {
      cancelled = true;
      void stop();
    };
  }, [active, elementId]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onActiveChange(!active)}
          className="inline-flex items-center gap-2 rounded-xl bg-liga-blue px-4 py-2.5 font-display text-sm font-semibold text-white hover:bg-liga-blue/90"
        >
          {active ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
          {active ? 'Fechar câmera' : 'Ler QR Code'}
        </button>
        {starting && (
          <span className="inline-flex items-center gap-2 font-display text-sm text-white/60">
            <Flashlight className="h-4 w-4 animate-pulse" /> Abrindo câmera…
          </span>
        )}
      </div>

      {error && (
        <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 font-display text-sm text-amber-100">
          {error}
        </p>
      )}

      <div
        id={elementId}
        className={
          active
            ? 'overflow-hidden rounded-2xl border border-white/15 bg-black [&_video]:max-h-[360px] [&_video]:w-full [&_video]:object-cover'
            : 'hidden'
        }
      />

      {active && (
        <p className="font-display text-xs text-white/45">
          Aponte a câmera para o QR do comprovante. O token será preenchido automaticamente.
        </p>
      )}
    </div>
  );
}

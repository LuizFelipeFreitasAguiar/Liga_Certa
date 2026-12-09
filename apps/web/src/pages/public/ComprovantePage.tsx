import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Download, Share2 } from 'lucide-react';

const API = import.meta.env.VITE_API_URL || '/api';

export default function ComprovantePage() {
  const { token } = useParams();
  const { data, isLoading, isError } = useQuery({
    queryKey: ['comprovante', token],
    queryFn: async () => {
      const res = await fetch(`${API}/public/comprovante/${token}`);
      if (!res.ok) throw new Error('not found');
      return res.json();
    },
    enabled: !!token,
  });

  if (isLoading) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">Carregando...</div>;
  }
  if (isError || !data) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-950 text-white">Comprovante inválido.</div>;
  }

  const verifyUrl = typeof window !== 'undefined' ? `${window.location.origin}/comprovante/${token}` : `/comprovante/${token}`;
  const qrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(verifyUrl)}`;
  const primary = data.championship?.primaryColor || '#1d4ed8';
  const statusLabel =
    data.status === 'APPROVED' ? 'Aprovado' : data.status === 'REJECTED' ? 'Rejeitado' : data.status === 'INCOMPLETE' ? 'Incompleto' : 'Pendente';

  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title: 'Comprovante de inscrição', url: verifyUrl, text: `${data.athleteName} — ${data.championship?.name}` });
    } else {
      await navigator.clipboard.writeText(verifyUrl);
      alert('Link copiado');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8 text-white">
      <div
        id="comprovante-print"
        className="mx-auto max-w-md overflow-hidden rounded-2xl border border-white/10 bg-slate-900 shadow-xl"
        style={{ borderTopColor: primary, borderTopWidth: 4 }}
      >
        <div className="space-y-4 p-6 text-center">
          {data.championship?.logoUrl && (
            <img src={data.championship.logoUrl} alt="" className="mx-auto h-16 w-16 object-contain" />
          )}
          <div>
            <p className="text-xs uppercase tracking-wide text-white/50">Comprovante de inscrição</p>
            <h1 className="font-display text-xl font-semibold">{data.championship?.name}</h1>
          </div>
          <div className="rounded-xl bg-white/5 p-4">
            <p className="font-display text-2xl font-bold">{data.athleteName}</p>
            <p className="mt-1 text-white/70">{data.teamName}</p>
            <p className="text-sm text-white/50">{data.categoryName || 'Categoria a definir'}</p>
            <p className="mt-2 font-mono text-sm">Nº {data.registrationNumber}</p>
            <p className="mt-1 text-sm" style={{ color: primary }}>
              Situação: {statusLabel}
            </p>
          </div>
          <img src={qrSrc} alt="QR Code" className="mx-auto rounded-lg bg-white p-2" width={220} height={220} />
          <p className="text-xs text-white/40">QR individual — sem dados pessoais sensíveis</p>
        </div>
      </div>
      <div className="mx-auto mt-6 flex max-w-md gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-white/10 py-3 text-sm font-medium"
        >
          <Download className="h-4 w-4" /> PDF / Imprimir
        </button>
        <button
          type="button"
          onClick={share}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-medium text-white"
          style={{ background: primary }}
        >
          <Share2 className="h-4 w-4" /> Compartilhar
        </button>
      </div>
    </div>
  );
}

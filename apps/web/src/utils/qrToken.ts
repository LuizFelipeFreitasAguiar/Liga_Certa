/** Extrai o token do QR (URL do comprovante ou token puro). */
export function extractQrToken(raw: string): string {
  const value = String(raw || '').trim();
  if (!value) return '';

  // URL completa: .../comprovante/<token>
  try {
    const url = new URL(value);
    const parts = url.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => p.toLowerCase() === 'comprovante');
    if (idx >= 0 && parts[idx + 1]) return parts[idx + 1].trim();
  } catch {
    /* não é URL absoluta */
  }

  // Path relativo: /comprovante/<token> ou comprovante/<token>
  const m = /(?:^|\/)comprovante\/([^/?#]+)/i.exec(value);
  if (m?.[1]) return decodeURIComponent(m[1]).trim();

  // Token puro (hex / uuid-like)
  return value.replace(/\s+/g, '');
}

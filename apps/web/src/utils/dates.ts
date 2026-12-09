/** Datas no padrão brasileiro DD/MM/YYYY — armazenamento sempre ISO YYYY-MM-DD. */

const BR_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})/;

export function isoToBr(iso?: string | null): string {
  if (!iso) return '';
  const m = ISO_RE.exec(String(iso).trim());
  if (!m) return '';
  return `${m[3]}/${m[2]}/${m[1]}`;
}

export function brToIso(br?: string | null): string | null {
  if (!br) return null;
  const cleaned = String(br).trim();
  const isoTry = ISO_RE.exec(cleaned);
  if (isoTry) {
    return isValidYmd(Number(isoTry[1]), Number(isoTry[2]), Number(isoTry[3]))
      ? `${isoTry[1]}-${isoTry[2]}-${isoTry[3]}`
      : null;
  }
  const m = BR_RE.exec(cleaned);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  const y = Number(m[3]);
  if (!isValidYmd(y, mo, d)) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function isValidYmd(y: number, mo: number, d: number) {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1900 || y > 2100) return false;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
}

/** Máscara de digitação DD/MM/YYYY */
export function maskBrDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

export function ageOnReference(birthIso: string, referenceIso: string): number {
  const [by, bm, bd] = birthIso.split('-').map(Number);
  const [ry, rm, rd] = referenceIso.split('-').map(Number);
  let age = ry - by;
  if (rm < bm || (rm === bm && rd < bd)) age -= 1;
  return age;
}

export function formatBrDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function todayIsoSaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

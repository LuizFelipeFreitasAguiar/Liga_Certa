/** Contatos oficiais Liga Certa */
export const CONTACT_WHATSAPP_DISPLAY = '(61) 98611-1879';
export const CONTACT_WHATSAPP_E164 = '5561986111879';
export const CONTACT_WHATSAPP_URL = `https://wa.me/${CONTACT_WHATSAPP_E164}`;
export const CONTACT_EMAIL = 'suporteLigaCerta@gmail.com';
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

export const FREE_TEAM_QUOTA = 4;

export function planWhatsAppMessage(extra = '') {
  const base =
    'Olá! Quero assinar o plano da Liga Certa (R$ 25 por participante / R$ 9.000 para 360 / 60 dias).';
  return `${CONTACT_WHATSAPP_URL}?text=${encodeURIComponent(`${base}${extra ? ` ${extra}` : ''}`)}`;
}

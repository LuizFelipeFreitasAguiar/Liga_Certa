/** Contatos oficiais Liga Certa */
export const CONTACT_WHATSAPP_DISPLAY = '(61) 98611-1879';
export const CONTACT_WHATSAPP_E164 = '5561986111879';
export const CONTACT_WHATSAPP_URL = `https://wa.me/${CONTACT_WHATSAPP_E164}`;
export const CONTACT_EMAIL = 'suporteligacerta@gmail.com';
export const CONTACT_MAILTO = `mailto:${CONTACT_EMAIL}`;

export const FREE_TEAM_QUOTA = 4;
export const PRICE_PER_PARTICIPANT = 25;

export type PlanOption = {
  id: string;
  name: string;
  blurb: string;
  priceLabel: string;
  priceHint?: string;
  participants?: number;
  totalLabel?: string;
  teams: string;
  validity: string;
  featured?: boolean;
  free?: boolean;
  cta: 'register' | 'contact';
};

/** Pacotes comerciais (R$ 25 por participante, 60 dias). Admin libera a cota de times. */
export const PLAN_OPTIONS: PlanOption[] = [
  {
    id: 'gratis',
    name: 'Grátis',
    blurb: 'Para testar a organização com poucos times.',
    priceLabel: 'R$ 0',
    teams: `até ${FREE_TEAM_QUOTA} times`,
    validity: 'sem prazo',
    free: true,
    cta: 'register',
  },
  {
    id: 'essencial',
    name: 'Essencial',
    blurb: 'Torneios menores e ligas de bairro.',
    priceLabel: 'R$ 25',
    priceHint: '/ participante',
    participants: 80,
    totalLabel: 'R$ 2.000,00',
    teams: 'até 16 times',
    validity: '60 dias',
    cta: 'contact',
  },
  {
    id: 'liga',
    name: 'Liga',
    blurb: 'Mais times e rodadas no mesmo ciclo.',
    priceLabel: 'R$ 25',
    priceHint: '/ participante',
    participants: 180,
    totalLabel: 'R$ 4.500,00',
    teams: 'até 32 times',
    validity: '60 dias',
    featured: true,
    cta: 'contact',
  },
  {
    id: 'federacao',
    name: 'Federação',
    blurb: 'Volume alto para federações e grandes ligas.',
    priceLabel: 'R$ 25',
    priceHint: '/ participante',
    participants: 360,
    totalLabel: 'R$ 9.000,00',
    teams: 'até 64 times',
    validity: '60 dias',
    cta: 'contact',
  },
];

export function planWhatsAppMessage(extra = '', planName?: string) {
  const planBit = planName ? ` Plano: ${planName}.` : '';
  const base =
    `Olá! Quero assinar a Liga Certa.${planBit} (R$ ${PRICE_PER_PARTICIPANT} por participante / validade 60 dias).`;
  return `${CONTACT_WHATSAPP_URL}?text=${encodeURIComponent(`${base}${extra ? ` ${extra}` : ''}`)}`;
}

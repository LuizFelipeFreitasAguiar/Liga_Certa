/** Rótulos e textos em português — nada em inglês na interface. */

export const STANDING_FIELD_LABELS = {
  played: 'Jogos',
  wins: 'Vitórias',
  draws: 'Empates',
  losses: 'Derrotas',
  goalsFor: 'Gols pró',
  goalsAgainst: 'Gols contra',
  points: 'Pontos',
} as const;

export const STANDING_SHORT = {
  played: 'J',
  wins: 'V',
  draws: 'E',
  losses: 'D',
  goalsFor: 'GP',
  goalsAgainst: 'GC',
  points: 'Pts',
} as const;

export const ROLE_LABELS = {
  ADMIN: 'Administrador',
  ORGANIZER: 'Organização',
  STAFF: 'Mesário',
  TEAM: 'Time',
  VIEWER: 'Visitante',
} as const;

export const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Rascunho',
  ACTIVE: 'Em andamento',
  FINISHED: 'Encerrado',
  SCHEDULED: 'Agendada',
  LIVE: 'Ao vivo',
  CANCELLED: 'Cancelada',
  LEAGUE: 'Pontos corridos',
  CUP: 'Copa (mata-mata)',
  GROUPS_CUP: 'Grupos + mata-mata',
  CHAMPIONSHIP: 'Campeonato',
  TEAM: 'Time',
  FAN: 'Torcedor',
};

export function statusLabel(value?: string | null) {
  if (!value) return '';
  return STATUS_LABELS[value] || value;
}

export function isOrgRole(role?: string | null) {
  return role === 'ADMIN' || role === 'ORGANIZER';
}

export type UserRole = 'ADMIN' | 'ORGANIZER' | 'TEAM' | 'VIEWER' | 'STAFF';

export type RegistrationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'INCOMPLETE';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
  teamId?: string;
  mustChangePassword?: boolean;
  createdAt: string;
}

export type ChampionshipFormat = 'LEAGUE' | 'CUP' | 'GROUPS_CUP';

export interface Category {
  id: string;
  name: string;
  ageMin: number;
  ageMax: number;
  maxSlots?: number | null;
}

export interface Championship {
  id: string;
  name: string;
  season: string;
  description?: string;
  logoUrl?: string;
  bannerUrl?: string;
  location?: string;
  regulation?: string;
  status: 'DRAFT' | 'ACTIVE' | 'FINISHED';
  format?: ChampionshipFormat;
  groupCount?: number;
  startDate?: string;
  endDate?: string;
  registrationStart?: string;
  registrationEnd?: string;
  maxTeams?: number;
  athleteGoal?: number;
  maxAthletes?: number;
  maxAthletesPerTeam?: number;
  ageMin?: number;
  ageMax?: number;
  ageReferenceDate?: string;
  termsParticipation?: string;
  termsImageUse?: string;
  termsVersion?: string;
  primaryColor?: string;
  secondaryColor?: string;
  registrationsOpen?: boolean;
  categories?: Category[];
  slug?: string;
  inviteSlug?: string;
  registrationPublicPath?: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  shieldUrl?: string;
  championshipId: string | null;
  groupId?: string | null;
  playerCount?: number;
}

export interface ChampionshipGroup {
  id: string;
  name: string;
  teams?: Array<{ id: string; name: string; shieldUrl?: string | null }>;
}

export interface Player {
  id: string;
  name: string;
  number: number;
  position: string;
  photoUrl?: string;
  teamId: string;
  championshipId?: string;
  birthDate?: string;
  documentType?: 'CPF' | 'RG';
  documentNumber?: string;
  guardianName?: string;
  guardianCpf?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  registrationNumber?: string;
  registrationStatus?: RegistrationStatus;
  qrToken?: string;
  categoryId?: string;
  ageAtReference?: number;
}

export interface Coach {
  id: string;
  name: string;
  teamId: string;
}

export type StaffRole = 'HEAD_COACH' | 'ASSISTANT' | 'PHYSIO' | 'DELEGATE' | 'OTHER';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  teamId: string;
}

export interface MatchSheet {
  id: string;
  matchId: string;
  homeLineupJson?: unknown;
  awayLineupJson?: unknown;
  eventsJson?: unknown;
  notes?: string;
  publishedAt?: string;
  match?: Match;
  goals?: Goal[];
}

export interface Match {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore?: number;
  awayScore?: number;
  status: 'SCHEDULED' | 'LIVE' | 'FINISHED' | 'CANCELLED';
  scheduledAt: string;
  roundId: string;
  roundNumber?: number;
  championshipId?: string;
  matchSheet?: MatchSheet;
  homeTeam?: { id: string; name: string; shortName?: string; shieldUrl?: string; championshipId?: string };
  awayTeam?: { id: string; name: string; shortName?: string; shieldUrl?: string; championshipId?: string };
}

export interface RoundReport {
  championshipId: string;
  championshipName?: string;
  roundNumber: number;
  matches: Match[];
}

export interface Standing {
  id: string;
  teamId: string;
  championshipId?: string;
  teamName: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

export interface Goal {
  id: string;
  minute: number;
  playerId: string;
  matchId: string;
  player?: { id: string; name: string; team?: { name: string } };
  match?: { id: string; homeTeam?: { name: string }; awayTeam?: { name: string } };
}

export interface BracketMatch {
  id: string;
  bracketSlot?: number;
  homeTeam?: { id: string; name: string };
  awayTeam?: { id: string; name: string };
  homeScore?: number;
  awayScore?: number;
  status?: Match['status'];
  roundNumber?: number;
  stage?: string;
}

export interface BracketData {
  championshipId: string;
  stages: {
    name: string;
    stage?: string;
    matches: BracketMatch[];
  }[];
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

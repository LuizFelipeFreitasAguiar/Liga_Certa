export type UserRole = 'ADMIN' | 'ORGANIZER' | 'TEAM' | 'VIEWER';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string | null;
  teamId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
}

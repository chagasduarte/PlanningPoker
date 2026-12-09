export type Role = 'voter' | 'observer';

/** Jogador presente na sala (id = id do socket). */
export interface User {
  id: string;
  name: string;
  role: Role;
  avatarUrl?: string | null;
  card?: string;
}

/** Conta autenticada via OAuth. */
export interface Account {
  id: string;
  name: string;
  email: string | null;
  avatarUrl: string | null;
  provider: 'google' | 'github';
}

/** Posição em porcentagem (0-100) relativa à área do jogo. */
export interface Coord {
  x: number;
  y: number;
}

export interface PaperBall {
  id: string;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  isVisible: boolean;
  impacting?: boolean;
  vx?: number;
  vy?: number;
  rotation?: number;
  vr?: number;
}

export interface RoomInfo {
  id: string;
  name: string;
  isPublic: boolean;
  ownerId: string;
  ownerName: string;
  createdAt: string;
  online: number;
  isOwner?: boolean;
}

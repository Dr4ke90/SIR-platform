export interface SessionInfo {
  sid: string;
  device: string;
  createdAt: number;
  lastActivityAt: number;
  expiresAt: number;
}

export interface SessionRow extends SessionInfo {
  userId: string;
  name: string;
  current: boolean;
}

export interface SessionStatus {
  rights: string[];
  idleUntil: number;
  expiresAt: number;
  now: number;
}

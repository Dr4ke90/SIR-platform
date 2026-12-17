// Duratele sunt în milisecunde. Activitatea nu prelungește limita absolută.
export const SESSION = {
  limit: 3,
  lifetime: 12 * 60 * 60_000,
  idle: 60 * 60_000,
  warning: 2 * 60_000,
  heartbeat: 5 * 60_000,
  poll: 60_000,
} as const;

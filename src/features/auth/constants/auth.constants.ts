// Toate duratele sunt exprimate în secunde.
export const LOGIN_LIMITS = {
  accountBlocks: [60, 300, 900, 1800],
  firstBlock: 3,
  resetAfter: 24 * 60 * 60,
  ipWindow: 15 * 60,
  ipFailures: 30,
  reservation: 30,
} as const;

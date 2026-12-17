// Configurarea centralizată a politicii de parole.
export const PASSWORD_POLICY = {
  minLength: 8,

  maxBytes: 72,
} as const;


// Mesaj reutilizabil pentru afișarea politicii de parole.
export const PASSWORD_POLICY_MESSAGE =
  `Minimum ${PASSWORD_POLICY.minLength} caractere, ` +
  `maximum ${PASSWORD_POLICY.maxBytes} de octeți.`;
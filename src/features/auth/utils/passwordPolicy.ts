import { PASSWORD_POLICY } from "../constants/password.constants";

// Validăm parola conform politicii de securitate.
export function validatePasswordPolicy(value: unknown): string | null {
  const { minLength, maxBytes } = PASSWORD_POLICY;

  if (typeof value !== "string" || !value.trim()) {
    return "Parola este obligatorie.";
  }

  if (Array.from(value).length < minLength) {
    return `Folosește cel puțin ${minLength} caractere.`;
  }

  if (new TextEncoder().encode(value).length > maxBytes) {
    return `Parola depășește ${maxBytes} de octeți. Scurtează textul.`;
  }

  return null;
}

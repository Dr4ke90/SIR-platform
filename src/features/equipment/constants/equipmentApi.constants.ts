// Adresa principală a modulului de echipamente.
const BASE_URL = "/api/equipment";

// Centralizăm endpoint-urile utilizate de modulul Equipment.
// Identificatorii dinamici sunt codificați înainte de utilizare.
export const EQUIPMENT_API = {
  // Listarea și crearea echipamentelor.
  BASE: BASE_URL,

  // Citirea și actualizarea unui echipament individual.
  BY_ID: (id: string) => `${BASE_URL}/${encodeURIComponent(id)}`,

  // Modificarea statusului unui echipament.
  STATUS: (id: string) => `${BASE_URL}/${encodeURIComponent(id)}/status`,

  // Preluarea multiplă în gestiune.
  ASSIGN_STOCKROOMS: `${BASE_URL}/assign-stockrooms`,

  // Stabilirea modului de alocare.
  ASSIGNMENT_MODE: `${BASE_URL}/assignment-mode`,
} as const;

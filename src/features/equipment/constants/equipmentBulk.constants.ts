// ============================================================
// LIMITELE OPERAȚIUNILOR ÎN MASĂ
// ============================================================

export const EQUIPMENT_BULK_LIMITS = {
  // Numărul maxim de echipamente selectate explicit
  // și memorate în interfața inventarului.
  MAX_EXPLICIT_SELECTION: 500,

  // Numărul maxim de echipamente preluate în gestiune
  // printr-o singură operațiune.
  MAX_STOCKROOM_ASSIGNMENT: 500,

  // Numărul maxim de echipamente pentru care putem
  // stabili modul de alocare printr-o singură operațiune.
  MAX_ASSIGNMENT_MODE: 500,

  // Numărul maxim de identificatori excluși acceptați
  // într-o cerere de rezolvare a selecției globale.
  MAX_EXCLUDED_IDS: 15000,
} as const;

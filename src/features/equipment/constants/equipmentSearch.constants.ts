import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

// Proprietățile echipamentului incluse în căutarea globală.
// Sunt incluse și proprietățile tehnice care nu apar în tabel.
export const EQUIPMENT_GLOBAL_SEARCH_FIELDS = [
  "id",
  "type",
  "category",
  "model",
  "series",
  "config",
  "imei",
  "simSn",
  "simNo",
] as const satisfies readonly (keyof StoredEquipment)[];

// Configurația căutării globale din inventar.
export const EQUIPMENT_GLOBAL_SEARCH_CONFIG = {
  // Numărul minim de caractere necesare căutării.
  MIN_LENGTH: 2,

  // Întârzierea înainte de transmiterea cererii către server.
  DEBOUNCE_MS: 350,
} as const;

import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";

import type { Asset } from "@/features/equipment/utils/custodyRules";

// Verificăm eligibilitatea pentru stabilirea inițială
// a modului de alocare.
export function canSetAssignmentMode(item: Asset): boolean {
  // Echipamentul trebuie să fie atribuit.
  if (stockLabel(item) !== "Atribuit") {
    return false;
  }

  // Echipamentul trebuie să aibă un responsabil real.
  if (!item.custodianId || item.custodianId === "E0000") {
    return false;
  }

  // Prevenim suprascrierea unui mod de alocare existent.
  if (item.assignmentMode !== undefined && item.assignmentMode !== null) {
    return false;
  }

  return true;
}

// Verificăm dacă întreaga selecție este eligibilă
// pentru stabilirea modului de alocare.
export function canSetBulkAssignmentMode(items: readonly Asset[]): boolean {
  // Nu permitem executarea operațiunii fără echipamente.
  if (items.length === 0) {
    return false;
  }

  // Fiecare echipament trebuie să apară o singură dată.
  const ids = new Set(items.map((item) => item.id));

  if (ids.size !== items.length) {
    return false;
  }

  // Toate echipamentele trebuie să respecte regulile individuale.
  return items.every(canSetAssignmentMode);
}

// Afișăm modul de alocare pentru echipamentele
// aflate în responsabilitatea unui angajat.
// Apartenența administrativă la gestiune se păstrează.
export function shouldShowAssignmentMode(item: Asset): boolean {
  const status = stockLabel(item);

  // Excludem responsabilul fictiv utilizat în documentele vechi.
  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  // Echipamentele pierdute păstrează alocarea existentă
  // atunci când au fost pierdute de un angajat.
  return hasCustodian && (status === "Atribuit" || status === "Pierdut");
}

import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";

import type { Asset } from "@/features/equipment/utils/custodyRules";

// Verificăm dacă unui echipament i se poate stabili
// modul de alocare prin operațiunea de clasificare inițială.
export function canSetAssignmentMode(item: Asset): boolean {
  // Echipamentul trebuie să fie atribuit.
  if (stockLabel(item) !== "Atribuit") {
    return false;
  }

  // Echipamentul trebuie să aibă un responsabil real.
  if (!item.custodianId || item.custodianId === "E0000") {
    return false;
  }

  // Echipamentele aflate în gestiune nu pot avea
  // un mod de alocare activ.
  if (item.stockroomId) {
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

// Determinăm dacă modul de alocare trebuie afișat.
// Echipamentele pierdute păstrează alocarea existentă
// atunci când se află în custodia unui angajat.
export function shouldShowAssignmentMode(item: Asset): boolean {
  const status = stockLabel(item);

  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  return (
    hasCustodian &&
    !item.stockroomId &&
    (status === "Atribuit" || status === "Pierdut")
  );
}

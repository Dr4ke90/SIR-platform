import { EQUIPMENT_DOCUMENT_ACTIONS } from "@/features/equipment/constants/equipmentDocumentActions";

import type { EquipmentDocumentAction } from "@/features/equipment/types/equipmentAction.type";

import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";

import type { Asset } from "@/features/equipment/utils/custodyRules";

// Determinăm operațiunile posibile asupra echipamentului
// în funcție de status, custodie și modul de alocare.
export function getEquipmentDocumentActions(
  item: Asset,
): EquipmentDocumentAction[] {
  const status = stockLabel(item);

  // Echipamentele neclasificate necesită preluare în gestiune.
  // Echipamentele casate nu mai permit operațiuni.
  if (status === "Neclasificat" || status === "Casat") {
    return [];
  }

  // Verificăm dacă echipamentul se află la un angajat real.
  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  // Verificăm dacă echipamentul se află într-o gestiune.
  const hasStockroom = Boolean(item.stockroomId);

  // Un echipament nu poate fi simultan în gestiune
  // și în custodia personală a unui angajat.
  if (hasCustodian && hasStockroom) {
    return [];
  }

  // Preluăm operațiunile configurate pentru statusul curent.
  const actions = EQUIPMENT_DOCUMENT_ACTIONS[status] ?? [];

  // Echipamentele aflate la un angajat.
  if (hasCustodian) {
    // Permitem recuperarea echipamentelor istorice
    // care au fost declarate defecte înaintea noilor reguli.
    if (status === "Defect") {
      return ["return"];
    }

    if (status !== "Atribuit") {
      return [];
    }

    // Echipamentele mobile pot fi transferate între angajați
    // sau mutate împreună cu responsabilul.
    if (item.assignmentMode === "mobile") {
      return actions.filter(
        (action) =>
          action === "return" ||
          action === "employeeTransfer" ||
          action === "locationTransfer" ||
          action === "projectTransfer",
      );
    }

    // Echipamentele fixe permit schimbarea responsabilului
    // fără modificarea automată a amplasamentului.
    if (item.assignmentMode === "fixed") {
      return actions.filter(
        (action) =>
          action === "return" ||
          action === "responsibilityTransfer" ||
          action === "locationTransfer",
      );
    }

    // Echipamentele istorice fără mod de alocare
    // pot fi returnate până la clasificarea acestora.
    return ["return"];
  }

  // Echipamentele aflate într-o gestiune.
  if (hasStockroom) {
    // Un echipament atribuit nu trebuie să figureze
    // simultan în stocul unei gestiuni.
    if (status === "Atribuit") {
      return [];
    }

    return [...actions];
  }

  // Nu permitem operațiuni asupra echipamentelor
  // care nu au o custodie identificabilă.
  return [];
}

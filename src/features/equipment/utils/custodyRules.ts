import {
  stockLabel,
  type Assignment,
  type StockStatus,
  type AssignmentMode,
  type RecoverableStockStatus,
} from "../types/equipmentAssignment.type";
import { getStatusBeforeLoss } from "@/features/equipment/utils/getStatusBeforeLoss";
export type Asset = Assignment & {
  id: string;
  custodianId?: string | null;
  projectId?: string | null;
  notes?: string;
};
export function distinctIds(ids: unknown): ids is string[] {
  return (
    Array.isArray(ids) &&
    ids.length > 0 &&
    ids.every((id) => typeof id === "string" && /^(CIT|CTM|CTB)/.test(id)) &&
    new Set(ids).size === ids.length
  );
}
// Stabilim proprietățile echipamentului la intrarea în gestiune.
// Eliminăm custodia anterioară și modul de alocare.
export function inStock(stockroomId: string, defective = false) {
  return {
    stockroomId,
    originRoomId: stockroomId,

    // Eliminăm responsabilul și alocarea anterioară.
    custodianId: null,
    assignmentMode: null,

    // Eliminăm referințele atribuirii anterioare.
    projectId: null,
    departmentId: null,
    locationId: null,

    // Stabilim statusul operațional rezultat.
    stockStatus: defective ? "Defect" : "Disponibil",
  };
}

// Stabilim custodia echipamentului la predarea către un angajat.
export function assign(
  stockroomId: string,
  custodianId: string,
  projectId: string,
  departmentId: string,
  locationId: string,
  assignmentMode: AssignmentMode | null = null,
) {
  return {
    // Echipamentul părăsește gestiunea.
    stockroomId: null,

    // Păstrăm gestiunea de proveniență pentru retur.
    originRoomId: stockroomId,

    // Stabilim responsabilul și modul de alocare.
    custodianId,
    assignmentMode,

    // Stabilim contextul organizațional.
    projectId,
    departmentId,
    locationId,

    stockStatus: "Atribuit",
  };
}

export function canMove(
  item: Asset,
  returning: boolean,
  room: string,
  employee: string,
  project: string,
) {
  if (returning)
    return (
      !item.stockroomId &&
      item.custodianId === employee &&
      employee !== "E0000" &&
      item.projectId === project &&
      (!item.originRoomId || item.originRoomId === room) &&
      ["Atribuit", "Defect"].includes(stockLabel(item))
    );
  return (
    item.stockroomId === room &&
    !item.custodianId &&
    item.stockStatus === "Disponibil"
  );
}

// Tranzițiile de status permise prin modificare manuală.
// Operațiunile care necesită proces-verbal sunt gestionate
// separat de modulul Mișcări.
// Tranzițiile de status permise prin modificare manuală.
// Operațiunile care necesită proces-verbal sunt gestionate
// separat de modulul Mișcări.
const MANUAL_STATUS_TRANSITIONS: Record<StockStatus, readonly StockStatus[]> = {
  Disponibil: ["Defect", "De casat", "Pierdut"],

  // Echipamentele atribuite pot fi declarate pierdute
  // fără modificarea responsabilului sau a proiectului.
  Atribuit: ["Pierdut"],

  Defect: ["Disponibil", "De casat", "Pierdut"],

  // Trimiterea și revenirea din service necesită documente.
  "În service": [],

  "De casat": ["Disponibil", "Defect", "Pierdut"],

  // Recuperarea se determină din istoricul echipamentului.
  Pierdut: [],

  // Casarea este definitivă.
  Casat: [],
};

// Determinăm statusurile disponibile în funcție de
// situația operațională și custodia echipamentului.
export function nextStatuses(
  item: Asset,
  statusBeforeLoss?: RecoverableStockStatus | null,
): StockStatus[] {
  const current = stockLabel(item);

  // Verificăm existența unui responsabil real.
  const hasCustodian = Boolean(
    item.custodianId && item.custodianId !== "E0000",
  );

  // Verificăm dacă echipamentul se află într-o gestiune.
  const hasStockroom = Boolean(item.stockroomId);

  // Blocăm echipamentele care prezintă o custodie inconsistentă.
  if (hasCustodian && hasStockroom) {
    return [];
  }

  // Echipamentele istorice necesită clasificare inițială.
  if (current === "Neclasificat") {
    return ["Disponibil", "Defect"];
  }

  // Recuperăm exclusiv statusul anterior declarării pierderii.
  if (current === "Pierdut") {
    // Lista paginată primește statusul anterior calculat pe server.
    // Documentele complete permit determinarea acestuia din istoric.
    const previousStatus =
      statusBeforeLoss !== undefined
        ? statusBeforeLoss
        : getStatusBeforeLoss(item);

    // Blocăm recuperarea dacă istoricul este incomplet.
    if (!previousStatus) {
      return [];
    }

    // Un echipament pierdut din custodia unui angajat
    // poate reveni exclusiv la statusul Atribuit.
    if (previousStatus === "Atribuit") {
      return hasCustodian && !hasStockroom ? ["Atribuit"] : [];
    }

    // Echipamentele pierdute din gestiune trebuie să păstreze
    // gestiunea în care se aflau înaintea pierderii.
    if (!hasStockroom || hasCustodian) {
      return [];
    }

    return [previousStatus];
  }

  // Echipamentele atribuite permit exclusiv declararea pierderii.
  // Pentru defectare sau casare este necesar mai întâi returul.
  if (hasCustodian) {
    return current === "Atribuit"
      ? [...MANUAL_STATUS_TRANSITIONS.Atribuit]
      : [];
  }

  // Un echipament atribuit fără responsabil este inconsistent.
  if (current === "Atribuit") {
    return [];
  }

  // Celelalte modificări manuale necesită o gestiune activă.
  if (!hasStockroom) {
    return [];
  }

  return [...(MANUAL_STATUS_TRANSITIONS[current] ?? [])];
}

// Validăm schimbarea manuală a statusului.
// Orice modificare necesită o justificare.
export function validChange(
  item: Asset,
  status: unknown,
  reason: unknown,
): status is StockStatus {
  // Motivul este obligatoriu și nu poate depăși 500 de caractere.
  if (typeof reason !== "string" || !reason.trim() || reason.length > 500) {
    return false;
  }

  // Verificăm dacă tranziția este permisă pentru echipament.
  return nextStatuses(item).some((allowedStatus) => allowedStatus === status);
}

import {
  stockLabel,
  type Assignment,
  type StockStatus,
  type AssignmentMode,
} from "../types/equipmentAssignment.type";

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
const MANUAL_STATUS_TRANSITIONS: Record<StockStatus, readonly StockStatus[]> = {
  Disponibil: ["Defect", "De casat"],

  Atribuit: [],

  Defect: ["Disponibil", "De casat"],

  "În service": [],

  "De casat": ["Disponibil", "Defect"],

  Casat: [],
};

// Determinăm statusurile care pot fi selectate manual,
// în funcție de statusul actual și custodia echipamentului.
export function nextStatuses(item: Asset): StockStatus[] {
  const current = stockLabel(item);

  // Echipamentele istorice fără custode pot fi clasificate
  // în momentul preluării inițiale în gestiune.
  if (current === "Neclasificat") {
    return ["Disponibil", "Defect"];
  }

  // Echipamentele aflate la un angajat trebuie returnate
  // și inspectate înainte de modificarea statusului.
  if (item.custodianId && item.custodianId !== "E0000") {
    return [];
  }

  // Modificările manuale sunt permise exclusiv pentru
  // echipamentele aflate într-o gestiune.
  if (!item.stockroomId) {
    return [];
  }

  // Returnăm o copie a tranzițiilor permise.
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

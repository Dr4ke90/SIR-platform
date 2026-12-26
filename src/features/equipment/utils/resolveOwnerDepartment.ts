import type { Stockroom } from "@/features/stockrooms/types/stockroom.type";

// Eroare specifică regulilor de proprietate patrimonială.
// Mesajele acestei erori pot fi transmise către interfață.
export class EquipmentOwnershipError extends Error {
  readonly statusCode = 400;

  constructor(message: string) {
    super(message);
    this.name = "EquipmentOwnershipError";
  }
}

// Determinăm proprietarul echipamentului pe baza gestiunii
// autorizate și a departamentului proprietar existent.
export function resolveOwnerDepartment(
  room: Pick<Stockroom, "departmentId">,
  currentOwnerDepartmentId?: string | null,
  equipmentId?: string,
): string {
  // Identificăm echipamentul în cazul operațiunilor multiple.
  const equipmentLabel = equipmentId
    ? `Echipamentul ${equipmentId}`
    : "Echipamentul";

  // Gestiunea trebuie să aparțină unui departament valid.
  if (typeof room.departmentId !== "string" || !room.departmentId.trim()) {
    throw new EquipmentOwnershipError(
      "Gestiunea selectată nu are un departament asociat.",
    );
  }

  const departmentId = room.departmentId.trim();

  // Echipamentele fără proprietar preiau departamentul gestiunii.
  if (currentOwnerDepartmentId == null) {
    return departmentId;
  }

  // Respingem identificatorii existenți cu format invalid.
  if (
    typeof currentOwnerDepartmentId !== "string" ||
    !currentOwnerDepartmentId.trim()
  ) {
    throw new EquipmentOwnershipError(
      "Departamentul proprietar al echipamentului este invalid.",
    );
  }

  // Prevenim transferurile patrimoniale accidentale.
  if (currentOwnerDepartmentId.trim() !== departmentId) {
    throw new EquipmentOwnershipError(
      `${equipmentLabel} aparține altui departament. Este necesar un transfer patrimonial.`,
    );
  }

  // Păstrăm proprietarul existent.
  return departmentId;
}

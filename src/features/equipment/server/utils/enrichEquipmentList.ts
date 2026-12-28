import type { EquipmentListRecord } from "@/features/equipment/types/equipmentListRecord.type";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import type { EquipmentListRelations } from "@/features/equipment/types/equipmentListRelations.type";
import type { RecoverableStockStatus } from "@/features/equipment/types/equipmentAssignment.type";

/**
 * Completează echipamentele paginii curente cu informațiile
 * relaționale necesare afișării în tabel.
 *
 * Funcția nu efectuează interogări suplimentare.
 */
export function enrichEquipmentList(
  equipment: readonly EquipmentListRecord[],
  relations: EquipmentListRelations,
  lossStatuses: ReadonlyMap<string, RecoverableStockStatus | null>,
): EquipmentListItem[] {
  return equipment.map((item) => {
    // Identificăm gestiunea curentă.
    const stockroom = relations.stockrooms.get(item.stockroomId?.trim() ?? "");

    // Identificăm echipamentele istorice aflate în rezervă.
    const isReserve = item.custodianId?.trim() === "E0000";

    // Determinăm departamentul operațional.
    const departmentId = stockroom?.departmentId ?? item.departmentId;

    // Determinăm locația efectivă.
    const locationId = stockroom?.locationId ?? item.locationId;

    return {
      // ========================================================
      // IDENTIFICAREA ECHIPAMENTULUI
      // ========================================================

      id: item.id,
      type: item.type,
      category: item.category,
      model: item.model,
      series: item.series,

      // ========================================================
      // STATUS ȘI MOD DE ALOCARE
      // ========================================================

      stockStatus: item.stockStatus,
      assignmentMode: item.assignmentMode,

      statusBeforeLoss:
        item.stockStatus === "Pierdut"
          ? (lossStatuses.get(item.id) ?? null)
          : undefined,

      // ========================================================
      // RESPONSABIL
      // ========================================================

      custodianId: item.custodianId,

      custodianName: isReserve
        ? "-"
        : (relations.employees.get(item.custodianId?.trim() ?? "") ?? "-"),

      // ========================================================
      // PROIECT
      // ========================================================

      projectId: item.projectId,

      projectName: isReserve
        ? "-"
        : (relations.projects.get(item.projectId?.trim() ?? "") ?? "-"),

      // ========================================================
      // GESTIUNE
      // ========================================================

      stockroomId: item.stockroomId,
      stockroomName: stockroom?.name ?? "—",
      originRoomId: item.originRoomId,

      // ========================================================
      // DEPARTAMENT PROPRIETAR
      // ========================================================

      ownerDepartmentId: item.ownerDepartmentId,

      ownerDepartmentName:
        relations.departments.get(item.ownerDepartmentId?.trim() ?? "") ?? "—",

      // ========================================================
      // AMPLASARE
      // ========================================================

      departmentName:
        relations.departments.get(departmentId?.trim() ?? "") ?? "—",

      locationName: relations.locations.get(locationId?.trim() ?? "") ?? "—",
    };
  });
}

import type { EquipmentSortField } from "@/features/equipment/types/equipmentQuery.type";

// Strategiile disponibile pentru sortarea inventarului.
export type EquipmentSortStrategy = "direct" | "computed" | "relational";

// Proprietățile existente direct în documentul echipamentului.
export type EquipmentDirectSortField = Extract<
  EquipmentSortField,
  "id" | "type" | "model" | "series"
>;

// Proprietățile calculate pe baza regulilor de business.
export type EquipmentComputedSortField = Extract<
  EquipmentSortField,
  "stockStatus" | "assignmentMode"
>;

// Proprietățile obținute din entitățile asociate.
export type EquipmentRelationalSortField = Exclude<
  EquipmentSortField,
  EquipmentDirectSortField | EquipmentComputedSortField
>;

// Direcțiile de sortare acceptate de MongoDB.
export type MongoSortDirection = 1 | -1;

// Entitățile utilizate pentru sortarea relațională.
export type EquipmentSortRelation =
  | "employee"
  | "project"
  | "stockroom"
  | "department"
  | "location";

// Identificatorii relațiilor existente pe echipament.
export type EquipmentRelationIdField =
  | "custodianId"
  | "projectId"
  | "stockroomId"
  | "ownerDepartmentId"
  | "departmentId"
  | "locationId";

// Configurația unei proprietăți relaționale.
export interface EquipmentRelationSortConfig {
  relation: EquipmentSortRelation;
  localField: EquipmentRelationIdField;

  // Permite determinarea relației din gestiunea curentă.
  placementField?: "departmentId" | "locationId";

  // Ignorăm responsabilul istoric de rezervă.
  excludeReserve?: boolean;
}

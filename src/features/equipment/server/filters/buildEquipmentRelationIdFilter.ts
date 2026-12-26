import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { EquipmentFilters } from "@/features/equipment/types/equipmentQuery.type";

// Construim filtrele pentru identificatorii entităților asociate
// care pot fi verificați direct în documentul echipamentului.
export function buildEquipmentRelationIdFilter(
  filters: EquipmentFilters = {},
): QueryFilter<StoredEquipment> {
  const filter: QueryFilter<StoredEquipment> = {};

  // Responsabilul echipamentului.
  if (filters.custodianId) {
    filter.custodianId = filters.custodianId;
  }

  // Proiectul în care este utilizat echipamentul.
  if (filters.projectId) {
    filter.projectId = filters.projectId;
  }

  // Gestiunea în care se află echipamentul.
  if (filters.stockroomId) {
    filter.stockroomId = filters.stockroomId;
  }

  // Gestiunea de origine a echipamentului.
  if (filters.originRoomId) {
    filter.originRoomId = filters.originRoomId;
  }

  // Departamentul proprietar al echipamentului.
  if (filters.ownerDepartmentId) {
    filter.ownerDepartmentId = filters.ownerDepartmentId;
  }

  return filter;
}

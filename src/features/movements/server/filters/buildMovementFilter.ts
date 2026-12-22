import type { MovementFilters } from "@/features/movements/types/movementQuery.type";

// Construim filtrul MongoDB pentru căutarea proceselor-verbale.
export function buildMovementFilter(
  filters: MovementFilters = {},
): Record<string, unknown> {
  const filter: Record<string, unknown> = {};

  // Grupăm condițiile care necesită căutarea simultană
  // în sursa și destinația documentului.
  const conditions: Record<string, unknown>[] = [];

  // Filtrăm după identificatorul procesului-verbal.
  if (filters.id) {
    filter.id = filters.id;
  }

  // Filtrăm după tipul mișcării.
  if (filters.type) {
    filter.type = filters.type;
  }

  // Filtrăm după autorul documentului.
  if (filters.createdBy) {
    filter.createdBy = filters.createdBy;
  }

  // Filtrăm după echipamentele incluse în procesul-verbal.
  if (filters.equipmentId) {
    filter["items.equipmentId"] = filters.equipmentId;
  }

  // Construim intervalul calendaristic.
  if (filters.dateFrom || filters.dateTo) {
    const dateFilter: {
      $gte?: Date;
      $lte?: Date;
    } = {};

    if (filters.dateFrom) {
      dateFilter.$gte = filters.dateFrom;
    }

    if (filters.dateTo) {
      dateFilter.$lte = filters.dateTo;
    }

    filter.date = dateFilter;
  }

  // Filtrăm după angajat, indiferent dacă predă sau primește.
  if (filters.employeeId) {
    conditions.push({
      $or: [
        { "source.employeeId": filters.employeeId },
        { "destination.employeeId": filters.employeeId },
      ],
    });
  }

  // Filtrăm după gestiunea sursă sau destinație.
  if (filters.stockroomId) {
    conditions.push({
      $or: [
        { "source.stockroomId": filters.stockroomId },
        { "destination.stockroomId": filters.stockroomId },
      ],
    });
  }

  // Filtrăm după proiectul sursă sau destinație.
  if (filters.projectId) {
    conditions.push({
      $or: [
        { "source.projectId": filters.projectId },
        { "destination.projectId": filters.projectId },
      ],
    });
  }

  // Filtrăm după departamentul sursă sau destinație.
  if (filters.departmentId) {
    conditions.push({
      $or: [
        { "source.departmentId": filters.departmentId },
        { "destination.departmentId": filters.departmentId },
      ],
    });
  }

  // Filtrăm după locația sursă sau destinație.
  if (filters.locationId) {
    conditions.push({
      $or: [
        { "source.locationId": filters.locationId },
        { "destination.locationId": filters.locationId },
      ],
    });
  }

  // Toate filtrele aplicate simultan trebuie îndeplinite.
  if (conditions.length > 0) {
    filter.$and = conditions;
  }

  return filter;
}

import {
  CHANGE_LOG_ENTITIES,
  type ChangeLogEntity,
  type GetChangeLogsParams,
} from "@/features/logs/types/changeLog.type";

// Verificăm dacă entitatea este acceptată de sistemul de loguri.
function isChangeLogEntity(value: string): value is ChangeLogEntity {
  return CHANGE_LOG_ENTITIES.some((entity) => entity === value);
}

// Validăm și normalizăm parametrii pentru citirea istoricului.
export function validateChangeLogParams(
  entityType: string,
  entityId: string,
  searchParams: URLSearchParams,
): GetChangeLogsParams {
  // Validăm tipul entității.
  if (!isChangeLogEntity(entityType)) {
    throw new RangeError("Tipul entității este invalid.");
  }

  // Validăm identificatorul entității.
  if (!entityId.trim() || entityId.length > 100) {
    throw new RangeError("Identificatorul entității este invalid.");
  }

  // Extragem parametrii de paginare cu valorile implicite.
  const page = Number(searchParams.get("page") ?? "1");
  const pageSize = Number(searchParams.get("pageSize") ?? "10");

  // Validăm numărul paginii.
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new RangeError("Numărul paginii este invalid.");
  }

  // Limităm numărul de înregistrări returnate.
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new RangeError("Dimensiunea paginii este invalidă.");
  }

  // Verificăm dacă poziția de început poate fi calculată în siguranță.
  if (!Number.isSafeInteger((page - 1) * pageSize)) {
    throw new RangeError("Parametrii de paginare sunt invalizi.");
  }

  return {
    entityType,
    entityId: entityId.trim(),
    page,
    pageSize,
  };
}

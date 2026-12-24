import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";

import { MovementError } from "@/features/movements/server/errors/MovementError";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import { EQUIPMENT_TYPES_CONFIG } from "@/features/equipment/constants/equipmentTypes";

import { isMovementType } from "@/features/movements/utils/isMovementType";

import type { MovementFilters } from "@/features/movements/types/movementQuery.type";

// Activăm suportul pentru UTC și fusuri orare.
dayjs.extend(utc);
dayjs.extend(timezone);

// Fusul orar utilizat pentru filtrarea calendaristică.
const TIME_ZONE = "Europe/Bucharest";

// Extragem prefixele documentelor din configurația mișcărilor.
const movementPrefixes = Object.values(MOVEMENT_TYPES).map(
  (movement) => movement.prefix,
);

// Extragem prefixele echipamentelor din configurația existentă.
const equipmentPrefixes = [
  ...new Set(EQUIPMENT_TYPES_CONFIG.map((equipment) => equipment.prefix)),
];

// Validăm identificatorii generali utilizați pentru filtrare.
function validateIdentifier(value: string, field: string): string {
  const normalizedValue = value.trim();

  // Acceptăm identificatori alfanumerici și UUID-uri.
  if (!/^[a-zA-Z0-9_-]+$/.test(normalizedValue)) {
    throw new MovementError("Identificatorul este invalid.", 400, field);
  }

  return normalizedValue;
}

// Validăm identificatorii formați din prefix și număr.
function validatePrefixedId(
  value: string,
  prefixes: readonly string[],
  field: string,
): string {
  const normalizedValue = value.trim();

  const isValid = prefixes.some((prefix) => {
    if (!normalizedValue.startsWith(prefix)) {
      return false;
    }

    const numericPart = normalizedValue.slice(prefix.length);

    // Identificatorii proceselor-verbale trebuie să conțină
    // minimum patru cifre și o valoare diferită de zero.
    if (field === "id") {
      return /^\d{4,}$/.test(numericPart) && !/^0+$/.test(numericPart);
    }

    // Păstrăm compatibilitatea cu identificatorii echipamentelor.
    return /^\d+$/.test(numericPart);
  });

  if (!isValid) {
    throw new MovementError(
      "Identificatorul sau prefixul este invalid.",
      400,
      field,
    );
  }

  return normalizedValue;
}

// Validăm data calendaristică și o convertim în fusul orar
// utilizat de aplicație.
function validateDate(value: string, field: "dateFrom" | "dateTo"): Date {
  const normalizedValue = value.trim();

  // Acceptăm exclusiv formatul YYYY-MM-DD.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedValue)) {
    throw new MovementError(
      "Formatul datei trebuie să fie YYYY-MM-DD.",
      400,
      field,
    );
  }

  // Verificăm existența datei calendaristice.
  const parsedDate = dayjs.utc(normalizedValue);

  if (
    !parsedDate.isValid() ||
    parsedDate.format("YYYY-MM-DD") !== normalizedValue
  ) {
    throw new MovementError("Data calendaristică este invalidă.", 400, field);
  }

  // Convertim data în fusul orar al României.
  const localDate = dayjs.tz(normalizedValue, TIME_ZONE);

  // Includem integral prima și ultima zi selectată.
  return field === "dateFrom"
    ? localDate.startOf("day").toDate()
    : localDate.endOf("day").toDate();
}

// Validăm filtrele primite prin intermediul cererii HTTP.
export function validateMovementFilters(
  params: URLSearchParams,
): MovementFilters {
  const filters: MovementFilters = {};

  // Validăm identificatorul procesului-verbal.
  const id = params.get("id");

  if (id !== null) {
    filters.id = validatePrefixedId(id, movementPrefixes, "id");
  }

  // Validăm tipul mișcării.
  const type = params.get("type");

  if (type !== null) {
    if (!isMovementType(type)) {
      throw new MovementError("Tipul de mișcare este invalid.", 400, "type");
    }

    filters.type = type;
  }

  // Validăm identificatorul echipamentului.
  const equipmentId = params.get("equipmentId");

  if (equipmentId !== null) {
    filters.equipmentId = validatePrefixedId(
      equipmentId,
      equipmentPrefixes,
      "equipmentId",
    );
  }

  // Validăm identificatorii participanților și ai autorului.
  const identifierFields = [
    "employeeId",
    "stockroomId",
    "projectId",
    "departmentId",
    "locationId",
    "createdBy",
  ] as const;

  for (const field of identifierFields) {
    const value = params.get(field);

    if (value !== null) {
      filters[field] = validateIdentifier(value, field);
    }
  }

  // Validăm începutul intervalului calendaristic.
  const dateFrom = params.get("dateFrom");

  if (dateFrom !== null) {
    filters.dateFrom = validateDate(dateFrom, "dateFrom");
  }

  // Validăm sfârșitul intervalului calendaristic.
  const dateTo = params.get("dateTo");

  if (dateTo !== null) {
    filters.dateTo = validateDate(dateTo, "dateTo");
  }

  // Verificăm ordinea cronologică a intervalului.
  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    throw new MovementError(
      "Data de început nu poate fi ulterioară datei de sfârșit.",
      400,
      "dateTo",
    );
  }

  return filters;
}

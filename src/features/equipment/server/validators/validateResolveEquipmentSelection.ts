import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

import {
  EQUIPMENT_FILTER_FIELDS,
  EQUIPMENT_QUERY_LIMITS,
} from "@/features/equipment/constants/equipmentQuery.constants";

import { EQUIPMENT_TYPES_CONFIG } from "@/features/equipment/constants/equipmentTypes";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { validateEquipmentQuery } from "@/features/equipment/server/validators/validateEquipmentQuery";

import type {
  EquipmentSelectionCriteria,
  ResolveEquipmentSelectionRequest,
} from "@/features/equipment/types/equipmentSelection.type";

// ============================================================
// CONFIGURAȚIA VALIDĂRII
// ============================================================

// Acceptăm exclusiv proprietățile contractului API.
const REQUEST_FIELDS = new Set(["criteria", "excludedIds", "expectedCount"]);

const CRITERIA_FIELDS = new Set(["search", "filters"]);

// Reutilizăm filtrele disponibile în inventar.
const ALLOWED_FILTERS = new Set<string>(EQUIPMENT_FILTER_FIELDS);

// Extragem prefixele de inventar acceptate.
const EQUIPMENT_PREFIXES = [
  ...new Set(
    Object.values(EQUIPMENT_TYPES_CONFIG).map((config) => config.prefix),
  ),
];

// Determinăm limita maximă dintre operațiunile disponibile.
const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// VALIDAREA OBIECTELOR
// ============================================================

// Acceptăm exclusiv obiecte JSON, fără valori nule sau liste.
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Respingem proprietățile care nu aparțin contractului API.
function validateAllowedFields(
  data: Record<string, unknown>,
  allowedFields: ReadonlySet<string>,
): void {
  for (const field of Object.keys(data)) {
    if (!allowedFields.has(field)) {
      throw new EquipmentQueryError(
        "Cererea conține o proprietate necunoscută.",
        400,
      );
    }
  }
}

// ============================================================
// VALIDAREA CRITERIILOR DE SELECȚIE
// ============================================================

function validateCriteria(value: unknown): EquipmentSelectionCriteria {
  if (!isRecord(value)) {
    throw new EquipmentQueryError(
      "Criteriile selecției sunt invalide.",
      400,
      "criteria",
    );
  }

  validateAllowedFields(value, CRITERIA_FIELDS);

  const { search, filters } = value;

  if (!isRecord(filters)) {
    throw new EquipmentQueryError(
      "Filtrele selecției sunt invalide.",
      400,
      "filters",
    );
  }

  // Construim parametrii utilizați de validatorul inventarului.
  const params = new URLSearchParams();

  // Căutarea globală este opțională.
  if (search !== undefined) {
    if (typeof search !== "string") {
      throw new EquipmentQueryError(
        "Textul căutării globale este invalid.",
        400,
        "search",
      );
    }

    params.set("search", search);
  }

  // Acceptăm exclusiv filtrele cunoscute și valorile textuale.
  for (const [field, filterValue] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(field)) {
      throw new EquipmentQueryError(
        "Selecția conține un filtru necunoscut.",
        400,
        "filters",
      );
    }

    if (typeof filterValue !== "string") {
      throw new EquipmentQueryError(
        "Valoarea filtrului este invalidă.",
        400,
        field,
      );
    }

    params.set(field, filterValue);
  }

  // Reutilizăm regulile de validare și normalizare ale listei.
  const validated = validateEquipmentQuery(params);

  return {
    search: validated.search,
    filters: validated.filters ?? {},
  };
}

// ============================================================
// VALIDAREA IDENTIFICATORILOR EXCLUȘI
// ============================================================

function validateExcludedIds(value: unknown): string[] {
  if (!Array.isArray(value)) {
    throw new EquipmentQueryError(
      "Lista identificatorilor excluși este invalidă.",
      400,
      "excludedIds",
    );
  }

  // Verificăm limita înainte de parcurgerea identificatorilor.
  if (value.length > EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS) {
    throw new EquipmentQueryError(
      `Poți exclude maximum ${EQUIPMENT_BULK_LIMITS.MAX_EXCLUDED_IDS} de echipamente.`,
      400,
      "excludedIds",
    );
  }

  const ids = new Set<string>();

  for (const item of value) {
    if (
      typeof item !== "string" ||
      item.length > EQUIPMENT_QUERY_LIMITS.MAX_ID_LENGTH
    ) {
      throw new EquipmentQueryError(
        "Identificatorul echipamentului exclus este invalid.",
        400,
        "excludedIds",
      );
    }

    const id = item.trim();

    // Verificăm prefixul și componenta numerică.
    const isValid = EQUIPMENT_PREFIXES.some(
      (prefix) =>
        id.startsWith(prefix) && /^\d+$/.test(id.slice(prefix.length)),
    );

    if (!isValid) {
      throw new EquipmentQueryError(
        "Formatul identificatorului exclus este invalid.",
        400,
        "excludedIds",
      );
    }

    // Respingem duplicatele după normalizare.
    if (ids.has(id)) {
      throw new EquipmentQueryError(
        "Lista excluderilor conține identificatori duplicați.",
        400,
        "excludedIds",
      );
    }

    ids.add(id);
  }

  return [...ids];
}

// ============================================================
// VALIDAREA NUMĂRULUI AȘTEPTAT
// ============================================================

function validateExpectedCount(value: unknown): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) {
    throw new EquipmentQueryError(
      "Numărul echipamentelor selectate este invalid.",
      400,
      "expectedCount",
    );
  }

  if (value > MAX_RESOLVED_ITEMS) {
    throw new EquipmentQueryError(
      `Operațiunea permite maximum ${MAX_RESOLVED_ITEMS} de echipamente.`,
      400,
      "expectedCount",
    );
  }

  return value;
}

// ============================================================
// VALIDATORUL PRINCIPAL
// ============================================================

// Validăm și normalizăm cererea de rezolvare a selecției globale.
// Verificarea permisiunilor și a rezultatelor reale aparține serviciului.
export function validateResolveEquipmentSelection(
  input: unknown,
): ResolveEquipmentSelectionRequest {
  if (!isRecord(input)) {
    throw new EquipmentQueryError("Cererea de selecție este invalidă.", 400);
  }

  validateAllowedFields(input, REQUEST_FIELDS);

  // Verificăm întâi limitele numerice ale operațiunii.
  const expectedCount = validateExpectedCount(input.expectedCount);

  const excludedIds = validateExcludedIds(input.excludedIds);

  const criteria = validateCriteria(input.criteria);

  return {
    criteria,
    excludedIds,
    expectedCount,
  };
}

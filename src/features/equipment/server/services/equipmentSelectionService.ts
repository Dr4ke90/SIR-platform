import { can, device, type Access } from "@/features/permissions/policy";

import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { validateResolveEquipmentSelection } from "@/features/equipment/server/validators/validateResolveEquipmentSelection";

import { buildEquipmentFilter } from "@/features/equipment/server/services/buildEquipmentFilter";

import {
  getEquipmentSelection,
  getMatchingExcludedEquipmentIds,
} from "@/features/equipment/server/repositories/equipmentSelectionRepo";

import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";

import { canSetBulkAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";

import type {
  EquipmentSelectionItem,
  EquipmentSelectionEligibility,
  ResolveEquipmentSelectionResponse,
} from "@/features/equipment/types/equipmentSelection.type";

// ============================================================
// LIMITELE SELECȚIEI
// ============================================================

const MAX_RESOLVED_ITEMS = Math.max(
  EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT,
  EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE,
);

// ============================================================
// VERIFICAREA ELIGIBILITĂȚII
// ============================================================

// Determinăm operațiunile disponibile pentru întregul lot.
// Validările finale specifice operațiunii sunt executate
// în serviciile tranzacționale la confirmarea formularului.
function resolveEligibility(
  user: Access,
  items: readonly EquipmentSelectionItem[],
): EquipmentSelectionEligibility {
  // Verificăm dreptul de editare pentru fiecare echipament.
  const canEditAll =
    items.length > 0 && items.every((item) => can(user, device(item), "edit"));

  // Verificăm eligibilitatea inițială pentru preluarea în gestiune.
  const canAssignStockroom =
    user.role === "admin" &&
    canEditAll &&
    items.length <= EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT &&
    items.every(
      (item) =>
        stockLabel(item) === "Neclasificat" &&
        !item.stockroomId &&
        (!item.custodianId || item.custodianId === "E0000"),
    );

  // Reutilizăm regulile existente pentru modul de alocare.
  const canSetAssignmentMode =
    user.role === "admin" &&
    canEditAll &&
    items.length <= EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE &&
    canSetBulkAssignmentMode(items);

  return {
    canAssignStockroom,
    canSetAssignmentMode,
  };
}

// ============================================================
// REZOLVAREA SELECȚIEI GLOBALE
// ============================================================

export async function resolveEquipmentSelection(
  user: Access,
  input: unknown,
): Promise<ResolveEquipmentSelectionResponse> {
  // Ambele operațiuni disponibile momentan sunt rezervate
  // administratorilor aplicației.
  if (user.role !== "admin") {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a rezolva această selecție.",
      403,
    );
  }

  // Validăm criteriile, excluderile și numărul așteptat.
  const { criteria, excludedIds, expectedCount } =
    validateResolveEquipmentSelection(input);

  // Construim același filtru autorizat utilizat în inventar.
  const filter = await buildEquipmentFilter(user, criteria);

  // Filtrele relaționale nu mai identifică rezultate.
  if (filter === null) {
    throw new EquipmentQueryError(
      "Selecția nu mai conține echipamente. Reîmprospătează inventarul.",
      409,
    );
  }

  // Verificăm dacă excluderile aparțin rezultatelor autorizate.
  if (excludedIds.length > 0) {
    const matchingIds = await getMatchingExcludedEquipmentIds(
      filter,
      excludedIds,
    );

    const matchingSet = new Set(matchingIds);

    // Comparăm identificatorii exact și respingem
    // rezultatele incomplete sau duplicate.
    if (
      matchingIds.length !== excludedIds.length ||
      matchingSet.size !== excludedIds.length ||
      !excludedIds.every((id) => matchingSet.has(id))
    ) {
      throw new EquipmentQueryError(
        "Selecția s-a modificat. Reîmprospătează inventarul.",
        409,
      );
    }
  }

  // Citim echipamentele eligibile pentru verificarea operațiunilor.
  // Repository-ul limitează numărul documentelor returnate.
  const items = await getEquipmentSelection(filter, excludedIds);

  // Verificăm independent limita reală a selecției.
  if (items.length > MAX_RESOLVED_ITEMS) {
    throw new EquipmentQueryError(
      `Selecția depășește limita de ${MAX_RESOLVED_ITEMS} de echipamente.`,
      400,
      "expectedCount",
    );
  }

  // Detectăm modificările de volum intervenite între selectarea
  // rezultatelor și solicitarea operațiunii.
  if (items.length !== expectedCount) {
    throw new EquipmentQueryError(
      "Numărul echipamentelor s-a modificat. Reîmprospătează inventarul.",
      409,
      "expectedCount",
    );
  }

  // Extragem exclusiv identificatorii necesari operațiunilor.
  const equipmentIds = items.map((item) => item.id);

  // Protejăm integritatea lotului.
  const uniqueIds = new Set(equipmentIds);
  const excludedSet = new Set(excludedIds);

  if (
    uniqueIds.size !== equipmentIds.length ||
    equipmentIds.some(
      (id) => typeof id !== "string" || !id.trim() || excludedSet.has(id),
    )
  ) {
    throw new EquipmentQueryError(
      "Selecția conține înregistrări inconsistente.",
      409,
    );
  }

  // Stabilim acțiunile permise pentru întregul lot.
  const eligibility = resolveEligibility(user, items);

  // Returnăm exclusiv informațiile necesare interfeței.
  return {
    equipmentIds,
    selectedCount: equipmentIds.length,
    eligibility,
  };
}

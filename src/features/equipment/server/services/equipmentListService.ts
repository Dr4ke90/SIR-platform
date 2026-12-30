import { can, type Access } from "@/features/permissions/policy";

import type {
  EquipmentQuery,
  EquipmentQueryResult,
} from "@/features/equipment/types/equipmentQuery.type";

import {
  getEquipmentList,
  countEquipment,
} from "@/features/equipment/server/repositories/equipmentRepo";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

import { buildEquipmentFilter } from "@/features/equipment/server/services/buildEquipmentFilter";

import { resolveEquipmentListRelations } from "@/features/equipment/server/services/resolveEquipmentListRelations";

import { resolveEquipmentLossStatuses } from "@/features/equipment/server/services/resolveEquipmentLossStatuses";

import { enrichEquipmentList } from "@/features/equipment/server/utils/enrichEquipmentList";

// ============================================================
// VERIFICAREA PERMISIUNILOR DE SORTARE
// ============================================================

// Prevenim sortarea după informații pe care utilizatorul
// nu are permisiunea să le vizualizeze.
function validateEquipmentSortAccess(
  user: Access,
  sortBy: EquipmentQuery["sortBy"],
): void {
  if (sortBy === "custodianName" && !can(user, "employees", "view")) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a sorta după responsabil.",
      403,
      "sortBy",
    );
  }

  if (sortBy === "projectName" && !can(user, "projects", "view")) {
    throw new EquipmentQueryError(
      "Nu ai permisiunea de a sorta după proiect.",
      403,
      "sortBy",
    );
  }
}

// ============================================================
// ÎNCĂRCAREA PAGINATĂ A INVENTARULUI
// ============================================================

/**
 * Returnează o pagină de echipamente autorizate,
 * filtrate, sortate și completate cu relațiile necesare.
 *
 * Parametrii sunt validați anterior prin validateEquipmentQuery.
 */
export async function readEquipmentList(
  user: Access,
  query: EquipmentQuery,
): Promise<EquipmentQueryResult> {
  const { page, pageSize, sortBy, sortDirection } = query;

  // Verificăm accesul la proprietățile protejate.
  validateEquipmentSortAccess(user, sortBy);

  // Construim filtrul complet al inventarului.
  // Acesta include permisiunile, căutarea și filtrele active.
  const filter = await buildEquipmentFilter(user, query);

  // Evităm interogarea MongoDB dacă filtrele relaționale
  // au determinat deja că nu există rezultate.
  if (filter === null) {
    return {
      data: [],
      page,
      pageSize,
      total: 0,
      totalPages: 0,
    };
  }

  // ============================================================
  // CITIREA PAGINII ȘI NUMĂRAREA REZULTATELOR
  // ============================================================

  // Executăm în paralel cele două interogări independente.
  // Utilizăm același filtru pentru rezultate și total.
  const [equipment, total] = await Promise.all([
    getEquipmentList(filter, page, pageSize, {
      sortBy,
      sortDirection,
    }),

    countEquipment(filter),
  ]);

  // Calculăm numărul total de pagini disponibile.
  const totalPages = Math.ceil(total / pageSize);

  // Evităm încărcarea relațiilor pentru o pagină goală.
  // Păstrăm totalul real inclusiv pentru paginile depășite.
  if (equipment.length === 0) {
    return {
      data: [],
      page,
      pageSize,
      total,
      totalPages,
    };
  }

  // ============================================================
  // ÎNCĂRCAREA RELAȚIILOR ȘI A STATUSURILOR
  // ============================================================

  // Rezolvăm independent relațiile paginii curente
  // și statusurile anterioare pierderii.
  const [relations, lossStatuses] = await Promise.all([
    // Tabelul principal nu afișează locațiile depozitelor.
    resolveEquipmentListRelations(user, equipment, {
      includeLocations: false,
    }),

    resolveEquipmentLossStatuses(equipment),
  ]);

  // ============================================================
  // CONSTRUIREA REZULTATULUI FINAL
  // ============================================================

  // Completăm exclusiv articolele din pagina solicitată.
  const data = enrichEquipmentList(equipment, relations, lossStatuses);

  return {
    data,
    page,
    pageSize,
    total,
    totalPages,
  };
}

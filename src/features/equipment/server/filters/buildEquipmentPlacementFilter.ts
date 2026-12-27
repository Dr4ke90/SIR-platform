import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { StockroomPlacement } from "@/features/stockrooms/types/stockroom.type";

// Proprietățile care pot fi moștenite din gestiunea curentă.
type PlacementField = "departmentId" | "locationId";

// Parametrii necesari construirii filtrului de amplasare.
interface EquipmentPlacementFilterOptions {
  departmentIds?: string[];
  locationIds?: string[];
  stockrooms: readonly StockroomPlacement[];
}

// Construim filtrul pentru o singură proprietate de amplasare.
function buildPlacementCondition(
  field: PlacementField,
  ids: readonly string[],
  stockrooms: readonly StockroomPlacement[],
): QueryFilter<StoredEquipment> {
  // Utilizăm Set pentru verificarea rapidă a identificatorilor.
  const selectedIds = new Set(ids);

  // Gestiunile care furnizează o valoare pentru proprietatea curentă.
  const assignedStockroomIds: string[] = [];

  // Gestiunile care corespund filtrului selectat.
  const matchingStockroomIds: string[] = [];

  for (const stockroom of stockrooms) {
    const value = stockroom[field];

    // Păstrăm comportamentul operatorului ?? utilizat în serviciu.
    // Dacă valoarea lipsește, utilizăm proprietatea echipamentului.
    if (value === undefined || value === null) {
      continue;
    }

    assignedStockroomIds.push(stockroom.id);

    if (selectedIds.has(value)) {
      matchingStockroomIds.push(stockroom.id);
    }
  }

  // Condiția aplicată direct proprietății echipamentului.
  const directCondition: QueryFilter<StoredEquipment> = {
    [field]: {
      $in: [...selectedIds],
    },
  };

  // Dacă nicio gestiune nu furnizează această proprietate,
  // filtrăm direct echipamentele.
  if (assignedStockroomIds.length === 0) {
    return directCondition;
  }

  // Utilizăm proprietatea echipamentului exclusiv atunci când
  // gestiunea curentă nu furnizează propria valoare.
  const fallbackCondition: QueryFilter<StoredEquipment> = {
    ...directCondition,
    stockroomId: {
      $nin: assignedStockroomIds,
    },
  };

  // Nicio gestiune nu corespunde filtrului.
  // Pot exista însă echipamente alocate direct.
  if (matchingStockroomIds.length === 0) {
    return fallbackCondition;
  }

  // Acceptăm echipamentele din gestiunile corespunzătoare
  // sau echipamentele care utilizează propria valoare.
  return {
    $or: [
      {
        stockroomId: {
          $in: matchingStockroomIds,
        },
      },
      fallbackCondition,
    ],
  };
}

// Construim filtrul complet pentru departamentul operațional
// și locația echipamentului.
export function buildEquipmentPlacementFilter({
  departmentIds,
  locationIds,
  stockrooms,
}: EquipmentPlacementFilterOptions): QueryFilter<StoredEquipment> {
  const conditions: QueryFilter<StoredEquipment>[] = [];

  // Evităm procesarea gestiunilor în lipsa filtrelor active.
  if (departmentIds === undefined && locationIds === undefined) {
    return {};
  }

  // Păstrăm același comportament ca serviciul de inventar
  // atunci când există identificatori de gestiune duplicați.
  const uniqueStockrooms = Array.from(
    new Map(stockrooms.map((stockroom) => [stockroom.id, stockroom])).values(),
  );

  // Construim condiția pentru departamentul operațional.
  if (departmentIds !== undefined) {
    conditions.push(
      buildPlacementCondition("departmentId", departmentIds, uniqueStockrooms),
    );
  }

  // Construim condiția pentru locație.
  if (locationIds !== undefined) {
    conditions.push(
      buildPlacementCondition("locationId", locationIds, uniqueStockrooms),
    );
  }

  // Evităm introducerea inutilă a operatorului $and
  // atunci când avem o singură condiție.
  if (conditions.length === 1) {
    return conditions[0];
  }

  // Ambele filtre trebuie îndeplinite simultan.
  return {
    $and: conditions,
  };
}

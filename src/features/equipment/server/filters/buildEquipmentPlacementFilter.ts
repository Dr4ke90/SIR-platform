import type { QueryFilter } from "mongoose";

import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { StockroomPlacement } from "@/features/stockrooms/types/stockroom.type";

// Parametrii necesari filtrării după departamentul operațional.
interface EquipmentPlacementFilterOptions {
  departmentIds?: string[];
  stockrooms: readonly StockroomPlacement[];
}

// Construim filtrul MongoDB pentru departamentul operațional.
export function buildEquipmentPlacementFilter({
  departmentIds,
  stockrooms,
}: EquipmentPlacementFilterOptions): QueryFilter<StoredEquipment> {
  // Evităm procesarea gestiunilor în lipsa filtrului.
  if (departmentIds === undefined) {
    return {};
  }

  // Eliminăm identificatorii de departamente duplicați.
  const selectedIds = new Set(departmentIds);

  // Păstrăm ultima înregistrare pentru fiecare gestiune.
  const uniqueStockrooms = new Map(stockrooms.map((room) => [room.id, room]));

  // Gestiunile care au un departament asociat.
  const assignedStockroomIds: string[] = [];

  // Gestiunile care corespund departamentelor selectate.
  const matchingStockroomIds: string[] = [];

  for (const room of uniqueStockrooms.values()) {
    // Dacă gestiunea nu are departament, utilizăm
    // departamentul asociat direct echipamentului.
    if (room.departmentId == null) {
      continue;
    }

    assignedStockroomIds.push(room.id);

    if (selectedIds.has(room.departmentId)) {
      matchingStockroomIds.push(room.id);
    }
  }

  // Filtrarea directă după departamentul echipamentului.
  const directCondition: QueryFilter<StoredEquipment> = {
    departmentId: {
      $in: [...selectedIds],
    },
  };

  // Nicio gestiune nu furnizează un departament.
  if (assignedStockroomIds.length === 0) {
    return directCondition;
  }

  // Utilizăm departamentul echipamentului doar dacă
  // gestiunea nu furnizează propriul departament.
  const fallbackCondition: QueryFilter<StoredEquipment> = {
    ...directCondition,
    stockroomId: {
      $nin: assignedStockroomIds,
    },
  };

  // Nicio gestiune nu corespunde filtrului.
  if (matchingStockroomIds.length === 0) {
    return fallbackCondition;
  }

  // Combinăm apartenența la gestiune cu atribuirea directă.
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

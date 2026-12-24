import type {
  MovementFormValues,
  MovementItemFormValues,
  MovementPartyFormValues,
} from "@/features/movements/types/movementForm.type";

import type {
  CreateMovementInput,
  CreateMovementItem,
  CreateHandoverMovementItem,
  CreateReturnMovementItem,
  CreateEmployeeSource,
  CreateEmployeeDestination,
  CreateStockroomParty,
} from "@/features/movements/types/createMovement.type";

// Pregătim informațiile comune ale unui echipament.
function buildMovementItem(item: MovementItemFormValues): CreateMovementItem {
  return {
    equipmentId: item.equipmentId.trim(),
    condition: item.condition.trim(),
    notes: item.notes.trim() || undefined,
  };
}

// Pregătim informațiile specifice unui echipament returnat.
function buildReturnMovementItem(
  item: MovementItemFormValues,
): CreateReturnMovementItem {
  const baseItem = buildMovementItem(item);

  // Verificăm statusul selectat pentru retur.
  if (!item.returnStatus) {
    throw new Error(
      `Selectează statusul pentru echipamentul ${item.equipmentId}.`,
    );
  }

  // Echipamentele defecte necesită o explicație.
  if (item.returnStatus === "Defect") {
    const defectReason = item.defectReason.trim();

    if (!defectReason) {
      throw new Error(
        `Specifică motivul defectului pentru echipamentul ${item.equipmentId}.`,
      );
    }

    return {
      ...baseItem,
      returnStatus: "Defect",
      defectReason,
    };
  }

  if (item.returnStatus === "Disponibil") {
    return {
      ...baseItem,
      returnStatus: "Disponibil",
    };
  }

  throw new Error("Statusul de retur este invalid.");
}

// Pregătim informațiile specifice unui echipament predat.
function buildHandoverMovementItem(
  item: MovementItemFormValues,
): CreateHandoverMovementItem {
  const baseItem = buildMovementItem(item);

  // Fiecare echipament predat trebuie să aibă
  // un mod de alocare valid.
  if (item.assignmentMode !== "mobile" && item.assignmentMode !== "fixed") {
    throw new Error(
      `Selectează modul de alocare pentru echipamentul ${item.equipmentId}.`,
    );
  }

  return {
    ...baseItem,
    assignmentMode: item.assignmentMode,
  };
}

// Pregătim informațiile gestiunii.
function buildStockroomParty(
  party: MovementPartyFormValues,
): CreateStockroomParty {
  return {
    stockroomId: party.stockroomId,
  };
}

// Pregătim informațiile angajatului care predă echipamentele.
function buildEmployeeSource(
  party: MovementPartyFormValues,
): CreateEmployeeSource {
  return {
    employeeId: party.employeeId,
    projectId: party.projectId,
  };
}

// Pregătim informațiile angajatului care primește echipamentele.
function buildEmployeeDestination(
  party: MovementPartyFormValues,
): CreateEmployeeDestination {
  return {
    employeeId: party.employeeId,
    projectId: party.projectId,
    departmentId: party.departmentId,
    locationId: party.locationId,
  };
}

// Transformăm valorile formularului în structura cererii API.
export function buildMovementPayload(
  values: MovementFormValues,
): CreateMovementInput {
  const { type, source, destination, items } = values;

  // Verificăm selectarea tipului de mișcare.
  if (!type) {
    throw new Error("Selectează tipul de mișcare.");
  }

  // Un proces-verbal trebuie să conțină cel puțin un echipament.
  if (items.length === 0) {
    throw new Error("Adaugă cel puțin un echipament.");
  }

  // Verificăm identificatorii echipamentelor.
  const equipmentIds = items.map((item) => item.equipmentId.trim());

  if (equipmentIds.some((id) => !id)) {
    throw new Error("Există echipamente fără identificator.");
  }

  // Nu permitem același echipament de mai multe ori.
  if (new Set(equipmentIds).size !== equipmentIds.length) {
    throw new Error("Același echipament nu poate fi adăugat de mai multe ori.");
  }

  // Normalizăm observațiile generale.
  const notes = values.notes.trim() || undefined;

  switch (type) {
    // Predare din gestiune către un angajat.
    case "handover":
      return {
        type,
        source: buildStockroomParty(source),
        destination: buildEmployeeDestination(destination),
        items: items.map(buildHandoverMovementItem),
        notes,
      };

    // Retur de la un angajat către o gestiune.
    case "return":
      return {
        type,
        source: buildEmployeeSource(source),
        destination: buildStockroomParty(destination),
        items: items.map(buildReturnMovementItem),
        notes,
      };

    // Transfer între doi angajați.
    case "employeeTransfer":
      return {
        type,
        source: buildEmployeeSource(source),
        destination: buildEmployeeDestination(destination),
        items: items.map(buildMovementItem),
        notes,
      };

    // Transfer între două gestiuni.
    case "stockroomTransfer":
      return {
        type,
        source: buildStockroomParty(source),
        destination: buildStockroomParty(destination),
        items: items.map(buildMovementItem),
        notes,
      };

    // Transfer între două locații.
    case "locationTransfer":
      return {
        type,
        source: {
          ...buildEmployeeSource(source),
          locationId: source.locationId,
        },
        destination: {
          locationId: destination.locationId,
        },
        items: items.map(buildMovementItem),
        notes,
      };

    // Transfer între două proiecte.
    case "projectTransfer":
      return {
        type,
        source: buildEmployeeSource(source),
        destination: {
          projectId: destination.projectId,
        },
        items: items.map(buildMovementItem),
        notes,
      };

    // Schimbăm exclusiv responsabilul echipamentelor fixe.
    case "responsibilityTransfer":
      return {
        type,

        source: buildEmployeeSource(source),

        destination: {
          employeeId: destination.employeeId,
        },

        items: items.map(buildMovementItem),

        notes,
      };

    default:
      throw new Error("Tipul de mișcare este invalid.");
  }
}

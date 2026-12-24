import { MovementError } from "@/features/movements/server/errors/MovementError";

import {
  isRecord,
  requiredText,
} from "@/features/movements/server/validators/validationHelpers";

import type { MovementType } from "@/features/movements/types/movement.type";

import type {
  CreateMovementInput,
  CreateStockroomParty,
  CreateEmployeeSource,
  CreateEmployeeDestination,
} from "@/features/movements/types/createMovement.type";

// Extragem tipurile participanților din contractul existent,
// păstrând corespondența dintre tipul mișcării, sursă și destinație.
type ValidatedMovementParties = {
  [T in MovementType]: Pick<
    Extract<CreateMovementInput, { type: T }>,
    "type" | "source" | "destination"
  >;
}[MovementType];

// Validăm structura sursei sau a destinației.
function validatePartyObject(
  value: unknown,
  field: "source" | "destination",
): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new MovementError(
      field === "source"
        ? "Datele sursei sunt invalide."
        : "Datele destinației sunt invalide.",
      400,
      field,
    );
  }

  return value;
}

// Validăm identificatorul unei gestiuni.
function validateStockroom(
  party: Record<string, unknown>,
  field: "source" | "destination",
): CreateStockroomParty {
  return {
    stockroomId: requiredText(
      party.stockroomId,
      field === "source"
        ? "Selectează gestiunea sursă."
        : "Selectează gestiunea destinație.",
      `${field}.stockroomId`,
    ),
  };
}

// Validăm angajatul care predă echipamentele
// și proiectul în cadrul căruia le are în custodie.
function validateEmployeeSource(
  party: Record<string, unknown>,
): CreateEmployeeSource {
  return {
    employeeId: requiredText(
      party.employeeId,
      "Selectează angajatul care predă echipamentele.",
      "source.employeeId",
    ),

    projectId: requiredText(
      party.projectId,
      "Selectează proiectul sursă.",
      "source.projectId",
    ),
  };
}

// Validăm angajatul care primește echipamentele
// și informațiile necesare atribuirii acestora.
function validateEmployeeDestination(
  party: Record<string, unknown>,
): CreateEmployeeDestination {
  return {
    employeeId: requiredText(
      party.employeeId,
      "Selectează angajatul care primește echipamentele.",
      "destination.employeeId",
    ),

    projectId: requiredText(
      party.projectId,
      "Selectează proiectul destinație.",
      "destination.projectId",
    ),

    departmentId: requiredText(
      party.departmentId,
      "Selectează departamentul.",
      "destination.departmentId",
    ),

    locationId: requiredText(
      party.locationId,
      "Selectează locația.",
      "destination.locationId",
    ),
  };
}

// Validăm participanții în funcție de tipul mișcării.
export function validateMovementParties(
  type: MovementType,
  source: unknown,
  destination: unknown,
): ValidatedMovementParties {
  const sourceParty = validatePartyObject(source, "source");

  const destinationParty = validatePartyObject(destination, "destination");

  switch (type) {
    // Predare dintr-o gestiune către un angajat.
    case "handover": {
      return {
        type,
        source: validateStockroom(sourceParty, "source"),
        destination: validateEmployeeDestination(destinationParty),
      };
    }

    // Retur de la un angajat într-o gestiune.
    case "return": {
      return {
        type,
        source: validateEmployeeSource(sourceParty),
        destination: validateStockroom(destinationParty, "destination"),
      };
    }

    // Transfer direct între doi angajați.
    case "employeeTransfer": {
      const from = validateEmployeeSource(sourceParty);

      const to = validateEmployeeDestination(destinationParty);

      if (from.employeeId === to.employeeId) {
        throw new MovementError(
          "Angajatul care primește trebuie să fie diferit de cel care predă.",
          400,
          "destination.employeeId",
        );
      }

      return {
        type,
        source: from,
        destination: to,
      };
    }

    // Transfer între două gestiuni distincte.
    case "stockroomTransfer": {
      const from = validateStockroom(sourceParty, "source");

      const to = validateStockroom(destinationParty, "destination");

      if (from.stockroomId === to.stockroomId) {
        throw new MovementError(
          "Gestiunea destinație trebuie să fie diferită de gestiunea sursă.",
          400,
          "destination.stockroomId",
        );
      }

      return {
        type,
        source: from,
        destination: to,
      };
    }

    // Transfer între locații cu păstrarea responsabilului.
    case "locationTransfer": {
      const employee = validateEmployeeSource(sourceParty);

      const sourceLocationId = requiredText(
        sourceParty.locationId,
        "Selectează locația sursă.",
        "source.locationId",
      );

      const destinationLocationId = requiredText(
        destinationParty.locationId,
        "Selectează locația destinație.",
        "destination.locationId",
      );

      if (sourceLocationId === destinationLocationId) {
        throw new MovementError(
          "Locația destinație trebuie să fie diferită de locația sursă.",
          400,
          "destination.locationId",
        );
      }

      return {
        type,
        source: {
          ...employee,
          locationId: sourceLocationId,
        },
        destination: {
          locationId: destinationLocationId,
        },
      };
    }

    // Transfer între proiecte cu păstrarea responsabilului.
    case "projectTransfer": {
      const from = validateEmployeeSource(sourceParty);

      const destinationProjectId = requiredText(
        destinationParty.projectId,
        "Selectează proiectul destinație.",
        "destination.projectId",
      );

      if (from.projectId === destinationProjectId) {
        throw new MovementError(
          "Proiectul destinație trebuie să fie diferit de proiectul sursă.",
          400,
          "destination.projectId",
        );
      }

      return {
        type,
        source: from,
        destination: {
          projectId: destinationProjectId,
        },
      };
    }

    // Schimbarea responsabilului echipamentelor fixe.
    case "responsibilityTransfer": {
      // Validăm responsabilul actual și proiectul sursă.
      const from = validateEmployeeSource(sourceParty);

      // Validăm identificatorul noului responsabil.
      const destinationEmployeeId = requiredText(
        destinationParty.employeeId,
        "Selectează noul responsabil.",
        "destination.employeeId",
      );

      // Prevenim schimbarea responsabilului cu aceeași persoană.
      if (from.employeeId === destinationEmployeeId) {
        throw new MovementError(
          "Noul responsabil trebuie să fie diferit de responsabilul actual.",
          400,
          "destination.employeeId",
        );
      }

      // Păstrăm exclusiv proprietățile permise.
      // Contextul organizațional va fi determinat pe server.
      return {
        type,
        source: from,

        destination: {
          employeeId: destinationEmployeeId,
        },
      };
    }

    default:
      throw new MovementError("Tipul de mișcare este invalid.", 400, "type");
  }
}

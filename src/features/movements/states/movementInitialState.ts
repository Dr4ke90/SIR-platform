import type {
  MovementFormValues,
  MovementPartyFormValues,
  MovementItemFormValues,
} from "@/features/movements/types/movementForm.type";

// Generăm valorile inițiale pentru participanții la mișcare.
export function createMovementPartyInitialState(): MovementPartyFormValues {
  return {
    employeeId: "",
    stockroomId: "",
    projectId: "",
    departmentId: "",
    locationId: "",
  };
}

// Generăm valorile inițiale pentru un echipament
// adăugat în procesul-verbal.
export function createMovementItemInitialState(
  equipmentId = "",
): MovementItemFormValues {
  return {
    equipmentId,
    condition: "",
    returnStatus: "",
    assignmentMode: "",
    defectReason: "",
    notes: "",
  };
}

// Generăm valorile inițiale ale formularului principal.
export function createMovementInitialState(): MovementFormValues {
  return {
    type: "",

    source: createMovementPartyInitialState(),

    destination: createMovementPartyInitialState(),

    items: [],

    notes: "",
  };
}

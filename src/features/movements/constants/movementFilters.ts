import type { MovementType } from "@/features/movements/types/movement.type";

// Grupurile de operațiuni afișate în navbar.
export const MOVEMENT_FILTERS = [
  {
    key: "",
    label: "Toate",
    types: [],
  },
  {
    key: "predari",
    label: "Predări",
    types: ["handover"],
  },
  {
    key: "retururi",
    label: "Retururi",
    types: ["return"],
  },
  {
    key: "transferuri",
    label: "Transferuri",
    types: [
      "employeeTransfer",
      "stockroomTransfer",
      "locationTransfer",
      "projectTransfer",
    ],
  },
  {
    key: "responsabil",
    label: "Schimbări responsabil",
    types: ["responsibilityTransfer"],
  },
] as const satisfies readonly {
  key: string;
  label: string;
  types: readonly MovementType[];
}[];

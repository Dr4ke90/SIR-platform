import type { SetAssignmentModeFormValues } from "@/features/equipment/types/setAssignmentMode.type";

// Starea inițială a formularului pentru stabilirea alocării.
// Administratorul trebuie să selecteze explicit modul dorit.
export const SET_ASSIGNMENT_MODE_INITIAL_STATE: SetAssignmentModeFormValues = {
  assignmentMode: "",
  reason: "",
};

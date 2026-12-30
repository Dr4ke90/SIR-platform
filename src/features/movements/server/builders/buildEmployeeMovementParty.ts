import type {
  ResolvedEmployee,
  ResolvedProject,
} from "@/features/movements/types/resolvedParticipant.type";

import type { EmployeeMovementParty } from "@/features/movements/types/movementParty.type";

// Construim participantul angajat folosind informațiile
// identificate și validate anterior pe server.
export function buildEmployeeMovementParty(
  employee: ResolvedEmployee,
  project: ResolvedProject,
): EmployeeMovementParty {
  return {
    kind: "employee",

    // Referințele către entitățile existente.
    employeeId: employee.id,
    projectId: project.id,

    // Păstrăm informațiile existente la momentul
    // emiterii procesului-verbal.
    snapshot: {
      employeeName: employee.name,
      employeePosition: employee.position ?? null,
      projectName: project.name,
    },
  };
}

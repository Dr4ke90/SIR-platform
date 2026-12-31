import type {
  ResolvedEmployee,
  ResolvedProject,
} from "@/features/movements/types/resolvedParticipant.type";

import type { EmployeeMovementParty } from "@/features/movements/types/movementParty.type";

// Construim participantul folosind informațiile
// identificate și validate anterior pe server.
export function buildEmployeeMovementParty(
  employee: Pick<ResolvedEmployee, "id" | "name" | "position">,
  project: ResolvedProject | null,
): EmployeeMovementParty {
  return {
    kind: "employee",

    // Identificatorul angajatului participant.
    employeeId: employee.id,

    // Proiectul este asociat doar participanților
    // pentru care operațiunea necesită un proiect.
    projectId: project?.id ?? null,

    // Păstrăm informațiile existente la momentul
    // emiterii procesului-verbal.
    snapshot: {
      employeeName: employee.name,
      employeePosition: employee.position ?? null,
      projectName: project?.name ?? null,
    },
  };
}

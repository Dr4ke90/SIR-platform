import "server-only";
import type { ClientSession } from "mongoose";

import { readEmployeeById } from "@/features/employees/server/services/employeeService";
import type { CreateEmployeeDestination } from "@/features/movements/types/createMovement.type";
import { MovementError } from "@/features/movements/server/errors/MovementError";
import { readProjectById } from "@/features/projects/server/services/projectService";
import type {
  ResolvedEmployee,
  ResolvedProject,
  ResolvedDepartment,
  ResolvedLocation,
  ResolvedStockroom,
} from "@/features/movements/types/resolvedParticipant.type";
import { getDepartment } from "@/features/departments/server/services/departmentService";
import {
  managedRoom,
  StockError,
  type Actor,
} from "@/features/stockrooms/server/services/stockroomService";
import { getLocation } from "@/features/locations/server/services/locationService";

// Identificăm angajatul și verificăm dacă poate participa
// la operațiunea de mișcare a echipamentelor.
export async function resolveEmployee(
  employeeId: string,
  party: "source" | "destination",
  session: ClientSession,
): Promise<ResolvedEmployee> {
  const field = `${party}.employeeId`;

  // Identificatorul istoric Rezervă nu reprezintă un angajat.
  // Echipamentele disponibile sunt administrate prin gestiuni.
  if (employeeId === "E0000") {
    throw new MovementError(
      "Rezerva nu poate fi utilizată ca angajat. Selectează o gestiune.",
      400,
      field,
    );
  }

  // Citim angajatul în cadrul tranzacției curente.
  const employee = await readEmployeeById(employeeId, session);

  // Verificăm existența angajatului.
  if (!employee) {
    throw new MovementError("Angajatul selectat nu există.", 404, field);
  }

  // Un angajat inactiv poate preda echipamentele existente,
  // dar nu poate primi echipamente noi.
  if (
    party === "destination" &&
    employee.status?.trim().toLowerCase() !== "activ"
  ) {
    throw new MovementError(
      "Doar un angajat activ poate primi echipamente.",
      409,
      field,
    );
  }

  // Returnăm exclusiv informațiile necesare procesării mișcării
  // și construirii snapshot-ului documentului.
  return {
    id: employee.id,
    name: employee.name,
    position: employee.position ?? "",
    projects: employee.projects ?? [],
    status: employee.status,
  };
}

// Identificăm proiectul asociat sursei sau destinației
// procesului-verbal de mișcare.
export async function resolveProject(
  projectId: string,
  party: "source" | "destination",
  session: ClientSession,
): Promise<ResolvedProject> {
  const field = `${party}.projectId`;

  // Citim proiectul în cadrul tranzacției curente.
  const project = await readProjectById(projectId, session);

  // Verificăm existența proiectului.
  if (!project) {
    throw new MovementError("Proiectul selectat nu există.", 404, field);
  }

  // Returnăm exclusiv informațiile necesare procesării mișcării
  // și construirii snapshot-ului documentului.
  return {
    id: project.id,
    name: project.name,
    status: project.status,
  };
}

// Identificăm primitorul și verificăm dacă acesta
// este asociat proiectului de destinație.
export async function resolveEmployeeDestination(
  destination: CreateEmployeeDestination,
  session: ClientSession,
): Promise<{
  employee: ResolvedEmployee;
  project: ResolvedProject;
}> {
  const employee = await resolveEmployee(
    destination.employeeId,
    "destination",
    session,
  );

  const project = await resolveProject(
    destination.projectId,
    "destination",
    session,
  );

  // Primitorul poate primi echipamente exclusiv
  // pentru proiectele cărora le este asociat.
  if (!employee.projects.includes(project.id)) {
    throw new MovementError(
      "Angajatul selectat nu este asociat proiectului de destinație.",
      409,
      "destination.projectId",
    );
  }

  return {
    employee,
    project,
  };
}

// Identificăm departamentul asociat sursei sau destinației
// procesului-verbal de mișcare.
export async function resolveDepartment(
  departmentId: string,
  party: "source" | "destination",
  session: ClientSession,
): Promise<ResolvedDepartment> {
  const field = `${party}.departmentId`;

  // Citim departamentul în cadrul tranzacției curente.
  const department = await getDepartment(departmentId, session);

  // Verificăm existența departamentului.
  if (!department) {
    throw new MovementError("Departamentul selectat nu există.", 404, field);
  }

  // Returnăm informațiile necesare construirii snapshot-ului.
  return {
    id: department.id,
    name: department.name,
  };
}

// Identificăm locația asociată sursei sau destinației
// procesului-verbal de mișcare.
export async function resolveLocation(
  locationId: string,
  party: "source" | "destination",
  session: ClientSession,
): Promise<ResolvedLocation> {
  const field = `${party}.locationId`;

  // Citim locația în cadrul tranzacției curente.
  const location = await getLocation(locationId, session);

  // Verificăm existența locației.
  if (!location) {
    throw new MovementError("Locația selectată nu există.", 404, field);
  }

  // Returnăm informațiile necesare construirii snapshot-ului.
  return {
    id: location.id,
    name: location.name,
  };
}

// Identificăm gestiunea, verificăm dreptul de administrare
// și încărcăm informațiile necesare procesului-verbal.
export async function resolveStockroom(
  actor: Actor,
  stockroomId: string,
  party: "source" | "destination",
  session: ClientSession,
): Promise<ResolvedStockroom> {
  const field = `${party}.stockroomId`;

  // managedRoom blochează gestiunea prin incrementarea reviziei.
  // Operația trebuie executată într-o tranzacție activă.
  if (!session.inTransaction()) {
    throw new Error("Identificarea gestiunii necesită o tranzacție activă.");
  }

  // Verificăm accesul administratorului sau al contului
  // autorizat să gestioneze gestiunea selectată.
  const stockroom = await managedRoom(actor, stockroomId, session).catch(
    (error: unknown) => {
      if (error instanceof StockError) {
        throw new MovementError(
          "Gestiunea nu există sau nu ai dreptul să o administrezi.",
          403,
          field,
        );
      }

      // Propagăm erorile tehnice pentru tratarea tranzacției.
      throw error;
    },
  );

  // Identificăm angajatul desemnat ca gestionar.
  // Gestionarul nu primește echipamentele în custodie personală.
  const manager = await readEmployeeById(stockroom.managerId, session);

  if (!manager || manager.id === "E0000") {
    throw new MovementError("Gestiunea nu are un gestionar valid.", 409, field);
  }

  // Identificăm departamentul asociat gestiunii.
  const department = await resolveDepartment(
    stockroom.departmentId,
    party,
    session,
  );

  // Identificăm locația fizică a gestiunii.
  const location = await resolveLocation(stockroom.locationId, party, session);

  // Returnăm informațiile necesare procesării mișcării
  // și construirii snapshot-ului istoric.
  return {
    id: stockroom.id,
    name: stockroom.name,
    managerId: stockroom.managerId,
    departmentId: stockroom.departmentId,
    locationId: stockroom.locationId,

    manager: {
      id: manager.id,
      name: manager.name,
      position: manager.position ?? "",
    },

    department,
    location,
  };
}

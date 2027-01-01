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
import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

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

// Identificăm persoana care efectuează predarea echipamentelor.
// Participarea la predare nu acordă drepturi asupra gestiunilor.
export async function resolveHandoverSender(
  employeeId: string,
  session: ClientSession,
): Promise<ResolvedEmployee> {
  // Reutilizăm verificările existente pentru identificarea angajatului.
  const employee = await resolveEmployee(employeeId, "source", session);

  // Doar angajații activi pot efectua predări din gestiune.
  if (employee.status?.trim().toLowerCase() !== "activ") {
    throw new MovementError(
      "Doar un angajat activ poate preda echipamente din gestiune.",
      409,
      "source.employeeId",
    );
  }

  return employee;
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

// Identificăm și autorizăm toate gestiunile implicate
// într-o operațiune de mișcare a echipamentelor.
export async function resolveMovementStockrooms(
  actor: Actor,
  equipment: readonly Pick<CustodyEquipment, "stockroomId">[],
  session: ClientSession,
): Promise<ReadonlyMap<string, string>> {
  // Autorizarea gestiunilor necesită o tranzacție activă.
  if (!session.inTransaction()) {
    throw new Error("Identificarea gestiunilor necesită o tranzacție activă.");
  }

  // Respingem operațiunile fără echipamente.
  if (equipment.length === 0) {
    throw new MovementError("Lista echipamentelor este goală.", 400, "items");
  }

  // Colectăm gestiunile distincte din inventar.
  const stockroomIds = new Set<string>();

  for (const [index, item] of equipment.entries()) {
    const stockroomId = item.stockroomId?.trim();

    // Echipamentele fără gestiune nu pot participa la operațiune.
    if (!stockroomId) {
      throw new MovementError(
        "Echipamentul nu aparține unei gestiuni.",
        409,
        `items.${index}.equipmentId`,
      );
    }

    stockroomIds.add(stockroomId);
  }

  // Memorăm denumirile gestiunilor autorizate.
  const stockroomNames = new Map<string, string>();

  // Folosim o ordine stabilă de blocare a gestiunilor
  // pentru operațiunile executate simultan.
  for (const stockroomId of [...stockroomIds].sort()) {
    try {
      // Verificăm drepturile operatorului și blocăm gestiunea
      // în cadrul tranzacției curente.
      const stockroom = await managedRoom(actor, stockroomId, session);

      // Prevenim construirea snapshoturilor incomplete.
      if (!stockroom.name?.trim()) {
        throw new MovementError(
          "Gestiunea nu are o denumire validă.",
          409,
          "items",
        );
      }

      stockroomNames.set(stockroomId, stockroom.name.trim());
    } catch (error) {
      // Nu expunem informații despre gestiunile neautorizate.
      if (error instanceof StockError) {
        throw new MovementError(
          "Nu ai dreptul să administrezi toate gestiunile selectate.",
          403,
          "items",
        );
      }

      // Propagăm erorile tehnice pentru anularea tranzacției.
      throw error;
    }
  }

  return stockroomNames;
}

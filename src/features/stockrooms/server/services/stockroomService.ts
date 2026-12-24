import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongoose";
import Employee from "@/features/employees/server/models/employee.model";
import User from "@/features/users/server/models/user.model";
import type { Access } from "@/features/permissions/policy";
import type { Stockroom } from "../../types/stockroom.type";
import { getDepartment } from "@/features/departments/server/services/departmentService";
import { getLocation } from "@/features/locations/server/services/locationService";
import {
  list,
  get,
  lockRoom,
  save,
  changeManager,
  managerTaken,
  updateStockroomDetails,
} from "../repositories/stockroomRepo";

export const getStockroom = get;
export const listStockrooms = list;

export type Actor = Access & { id: string };
export class StockError extends Error {}
export function check(
  value: unknown,
  message = "Date de gestiune invalide.",
): asserts value {
  if (!value) throw new StockError(message);
}
export function field(value: unknown, max = 120) {
  check(typeof value === "string" && value.trim() && value.length <= max);
  return value.trim();
}
export const allowed = (actor: Actor, room: Stockroom) =>
  actor.role === "admin" || actor.id === room.accountId;
export async function managedRoom(
  actor: Actor,
  id: unknown,
  session?: ClientSession,
) {
  const key = field(id);
  const room = await (session ? lockRoom(key, session) : get(key));
  check(room && allowed(actor, room), "Nu administrezi gestiunea selectată.");
  return room;
}
export async function visibleStockrooms(actor: Actor) {
  return (await list()).map((room) => ({
    id: room.id,
    name: room.name,
    departmentId: room.departmentId,
    locationId: room.locationId,
    authorized: allowed(actor, room),
    managerId: allowed(actor, room) ? room.managerId : "",
    ...(actor.role === "admin" && { accountId: room.accountId }),
  }));
}

export async function saveStockroom(
  actor: Actor,
  input: Record<string, unknown>,
  existingId?: string,
) {
  check(actor.role === "admin");
  // Edităm informațiile generale ale unei gestiuni existente.
  if (input.action === "updateDetails") {
    check(existingId, "Identificatorul gestiunii este obligatoriu.");

    // Validăm proprietățile care pot fi modificate.
    const name = field(input.name);
    const departmentId = field(input.departmentId);
    const locationId = field(input.locationId);

    // Verificăm existența gestiunii.
    const room = await get(existingId);

    check(room, "Gestiunea nu există.");

    // Verificăm existența departamentului și a locației.
    check(
      await getDepartment(departmentId),
      "Departamentul selectat nu există.",
    );

    check(await getLocation(locationId), "Locația selectată nu există.");

    // Actualizăm exclusiv informațiile generale.
    const updated = await updateStockroomDetails(
      existingId,
      name,
      departmentId,
      locationId,
    );

    check(
      updated,
      "Denumirea este deja utilizată sau gestiunea nu mai există.",
    );

    return;
  }

  const id = existingId ?? randomUUID();
  const managerId = field(input.managerId);
  const accountId = field(input.accountId);
  check(
    managerId !== "E0000" &&
      (await Employee.exists({
        id: managerId,
        status: { $not: /^inactiv$/i },
      })) &&
      (await User.exists({ id: accountId, active: { $ne: false } })),
    "Selectează un angajat și un cont activ.",
  );
  const event = {
    at: new Date(),
    actor: actor.id,
    manager: managerId,
    account: accountId,
  };
  check(
    !(await managerTaken(managerId, accountId, id)),
    "Angajatul sau contul administrează deja o gestiune.",
  );
  if (existingId) {
    const room = await get(existingId);
    check(
      room &&
        room.managerId === input.previous &&
        room.accountId === input.previousAccount,
      "Reîncarcă gestiunea.",
    );
    check(
      room.managerId !== managerId || room.accountId !== accountId,
      "Selectează alt gestionar sau cont.",
    );
    check(
      room.managerId === managerId || room.accountId !== accountId,
      "La schimbarea gestionarului selectează și contul noului angajat.",
    );
    const result = await changeManager(room, managerId, accountId, {
      ...event,
      previous: room.managerId,
      reason: field(input.reason, 500),
    });
    check(result.matchedCount === 1, "Gestiunea a fost modificată.");
    return;
  }
  const departmentId = field(input.departmentId);
  const locationId = field(input.locationId);
  check((await getDepartment(departmentId)) && (await getLocation(locationId)));
  check(
    await save(field(input.name), id, true, {
      departmentId,
      locationId,
      managerId,
      accountId,
      history: [{ ...event, reason: "Deschidere gestiune" }],
    }),
    "Denumire deja utilizată.",
  );
}

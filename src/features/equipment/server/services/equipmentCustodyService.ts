import type { ClientSession } from "mongoose";
import { can, device } from "@/features/permissions/policy";
import Employee from "@/features/employees/server/models/employee.model";
import Project from "@/features/projects/server/models/project.model";
import {
  assign,
  canMove,
  distinctIds,
  inStock,
} from "../../utils/custodyRules";
import { stockLabel } from "../../types/equipmentAssignment.type";
import { getDepartment } from "@/features/departments/server/services/departmentService";
import { getLocation } from "@/features/locations/server/services/locationService";
import { assets, record } from "../repositories/equipmentCustodyRepo";
import {
  check,
  field,
  managedRoom,
  type Actor,
} from "@/features/stockrooms/server/services/stockroomService";

export async function move(
  actor: Actor,
  body: Record<string, unknown>,
  returning: boolean,
  session: ClientSession,
) {
  const ids = body.eqList;
  check(distinctIds(ids), "Lista trebuie să conțină echipamente distincte.");
  const room = await managedRoom(actor, body.stockroomId, session);
  const employee = field(
    returning ? body.handoverPersonId : body.recipientPersonId,
  );
  const project = field(body.projectId);
  const documentId = field(body.id);
  check(
    employee !== "E0000" &&
      (await Employee.exists({
        id: employee,
        ...(!returning && {
          status: { $not: /^inactiv$/i },
          projects: project,
        }),
      }).session(session)),
    "Angajat invalid pentru acest proiect.",
  );
  check(await Project.exists({ id: project }).session(session));
  const items = await assets(ids, session);
  check(items.length === ids.length, "Lipsesc echipamente din listă.");
  const departmentId = returning
    ? items[0].departmentId
    : field(body.departmentId);
  const locationId = returning ? items[0].locationId : field(body.locationId);
  const department =
    departmentId && (await getDepartment(departmentId, session));
  if (!returning)
    check(department && locationId && (await getLocation(locationId, session)));
  const defects = body.defects ?? [];
  check(
    Array.isArray(defects) &&
      defects.every((id) => returning && ids.includes(id)),
  );
  if (defects.length)
    check(
      typeof body.reason === "string" && body.reason.trim(),
      "Explică defectul înainte de retur.",
    );
  const reason = defects.length ? field(body.reason, 500) : "";
  for (const item of items) {
    check(
      can(actor, device(item), "edit") &&
        canMove(item, returning, room.id, employee, project),
      "Un articol nu corespunde gestiunii, proiectului, responsabilului sau statusului.",
    );
    if (returning)
      check(
        item.departmentId === departmentId && item.locationId === locationId,
        "Folosește procese-verbale separate pentru alocări diferite.",
      );
    const defective = defects.includes(item.id);
    check(
      item.stockStatus !== "Defect" || defective,
      "Confirmă defectul la retur.",
    );
    const values = returning
      ? inStock(room.id, defective)
      : assign(room.id, employee, project, departmentId!, locationId!);
    const event = {
      at: new Date(),
      actor: actor.id,
      action: returning ? "Retur" : "Predare",
      documentId,
      reason: defective ? reason : "",
      from: stockLabel(item),
      to: values.stockStatus,
      stockroomId: room.id,
      ownerDepartmentId: item.ownerDepartmentId ?? undefined,
      employee,
      project,
      departmentId,
      locationId,
    };
    // Actualizăm custodia echipamentului și înregistrăm evenimentul.
    // Motivul defectului rămâne în istoricul operațiunii.
    const result = await record(item.id, values, event, session, documentId);
    check(result.matchedCount === 1);
  }
  // Semnatarii sunt angajați. Contul operatorului rămâne separat în istoric.
  return {
    id: documentId,
    date: field(body.date),
    eqList: ids,
    projectId: project,
    departmentId,
    locationId,
    department: department ? department.name : "",
    stockroomId: room.id,
    defects,
    reason,
    createdBy: actor.id,
    handoverPersonId: returning ? employee : room.managerId,
    recipientPersonId: returning ? room.managerId : employee,
  };
}

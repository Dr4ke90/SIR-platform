import type { ClientSession } from "mongoose";
import { can, device } from "@/features/permissions/policy";
import { inStock, validChange } from "../../utils/custodyRules";
import { stockLabel } from "../../types/equipmentAssignment.type";
import { assets, record } from "../repositories/equipmentCustodyRepo";
import { check, field, managedRoom, type Actor } from "@/features/stockrooms/server/services/stockroomService";
import { append } from "./equipmentCustodyService";

export async function changeStatus(actor: Actor, id: string, body: Record<string,unknown>, session: ClientSession) {
  const [item] = await assets([id],session);
  check(item && can(actor,device(item),"edit"));
  const reason = field(body.reason,500);
  const initialize = stockLabel(item) === "Neclasificat";
  const legacy = !item.stockStatus;
  if (legacy) check(actor.role === "admin", "Doar administratorul poate clasifica articolele vechi.");
  check(validChange(item,body.status,reason), "Schimbare de status nepermisă.");
  // Pentru un articol deja predat păstrăm custodia și stabilim doar gestiunea de origine.
  const roomId = item.stockroomId || item.originRoomId || (legacy ? body.stockroomId : undefined);
  const room = await managedRoom(actor,roomId,session);
  const assignment = initialize ? inStock(room.id, body.status === "Defect")
    : legacy ? {originRoomId:room.id} : {};
  const status = field(body.status);
  const event = { at: new Date(), actor: actor.id, action: initialize ? "Preluare în gestiune" : "Schimbare status",
    reason, from: stockLabel(item), to: status, stockroomId: room.id };
  const result = await record(id,{ ...assignment, stockStatus: status,
    notes: append(item.notes,status,reason) },event,session);
  check(result.matchedCount === 1);
}

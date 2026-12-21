import { stockLabel, statuses, type Assignment, type StockStatus } from "../types/equipmentAssignment.type";

export type Asset = Assignment & {id: string; custodianId?: string | null; projectId?: string | null; notes?: string};
export function distinctIds(ids: unknown): ids is string[] {
  return Array.isArray(ids) && ids.length > 0 && ids.every(id => typeof id === "string" && /^(CIT|CTM|CTB)/.test(id))
    && new Set(ids).size === ids.length;
}
export function inStock(stockroomId: string, defective = false) {
  return { stockroomId, originRoomId: stockroomId, custodianId: null, projectId: null,
    departmentId: null, locationId: null, stockStatus: defective ? "Defect" : "Disponibil" };
}
export function assign(stockroomId: string, custodianId: string, projectId: string, departmentId: string, locationId: string) {
  return { stockroomId: null, originRoomId: stockroomId, custodianId, projectId, departmentId, locationId, stockStatus: "Atribuit" };
}
export function canMove(item: Asset, returning: boolean, room: string, employee: string, project: string) {
  if (returning) return !item.stockroomId && item.custodianId === employee && employee !== "E0000"
    && item.projectId === project && (!item.originRoomId || item.originRoomId === room)
    && ["Atribuit","Defect"].includes(stockLabel(item));
  return item.stockroomId === room && !item.custodianId && item.stockStatus === "Disponibil";
}
// Atribuirea și eliberarea custodiei se fac numai prin documente.
export function nextStatuses(item: Asset): StockStatus[] {
  const current = stockLabel(item);
  if (current === "Casat") return [];
  if (current === "Neclasificat") return ["Disponibil", "Defect"];
  if (item.stockroomId) return statuses.filter(s => s !== "Atribuit" && s !== current);
  if (!item.custodianId || item.custodianId === "E0000") return [];
  return current === "Defect" ? ["Atribuit"] : ["Defect"];
}

export function validChange(item: Asset, status: unknown, reason: unknown): status is StockStatus {
  return typeof reason === "string" && !!reason.trim() && reason.length <= 500
    && nextStatuses(item).some(s => s === status);
}

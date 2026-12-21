import type { StockStatus } from "./equipmentAssignment.type";

// Statusurile permise la preluarea în gestiune.
export type AssignStockroomStatus = Extract<StockStatus, "Disponibil">;

// Valorile formularului permit un status inițial necompletat.
export interface AssignStockroomFormValues {
  stockroomId: string;
  status: AssignStockroomStatus | "";
  reason: string;
}

// Datele trimise către API trebuie să conțină un status valid.
export interface AssignStockroomPayload extends AssignStockroomFormValues {
  equipmentIds: string[];
  status: AssignStockroomStatus;
}

// Rezultatul operațiunii returnat de server.
export interface AssignStockroomResponse {
  success: boolean;
  updatedCount: number;
}

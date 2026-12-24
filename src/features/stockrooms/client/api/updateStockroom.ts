import axios from "axios";

import type { UpdateStockroomParams } from "@/features/stockrooms/types/stockroom.type";

// Actualizăm informațiile generale sau gestionarul unei gestiuni.
export async function updateStockroom({
  id,
  payload,
}: UpdateStockroomParams): Promise<void> {
  await axios.put(`/api/stockrooms/${encodeURIComponent(id)}`, payload);
}

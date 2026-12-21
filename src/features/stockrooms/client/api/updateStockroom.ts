import axios from "axios";
import type { StockroomInput } from "../../types/stockroom.type";

export async function updateStockroom({ id, payload }: { id: string; payload: StockroomInput }) {
  await axios.put("/api/stockrooms/" + encodeURIComponent(id), payload);
}

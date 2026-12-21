import axios from "axios";
import type { StockroomInput } from "../../types/stockroom.type";

export async function postStockroom(payload: StockroomInput) {
  await axios.post("/api/stockrooms", payload);
}

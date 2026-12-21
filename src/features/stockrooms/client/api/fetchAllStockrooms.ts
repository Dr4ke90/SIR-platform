import axios from "axios";
import type { Stockroom } from "../../types/stockroom.type";

export async function fetchAllStockrooms() {
  const { data } = await axios.get<{data: Stockroom[]}>("/api/stockrooms");
  return data.data;
}

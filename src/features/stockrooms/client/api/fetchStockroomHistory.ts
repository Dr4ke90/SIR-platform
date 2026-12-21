import axios from "axios";
import type { Change } from "../../types/stockroom.type";

export async function fetchStockroomHistory(id:string) {
  const {data} = await axios.get<{data: Change[]}>("/api/stockrooms/"+encodeURIComponent(id)+"/history");
  return data.data;
}

import { useQuery } from "@tanstack/react-query";
import { fetchStockroomHistory } from "../api/fetchStockroomHistory";

export function useStockroomHistory(id:string) {
  return useQuery({queryKey:["stockroomHistory",id],queryFn:()=>fetchStockroomHistory(id)});
}

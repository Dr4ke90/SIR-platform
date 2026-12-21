import axios from "axios";
import type { Location } from "@/features/locations/types/location.type";

// Creează o locație și returnează entitatea salvată.
export async function postLocation(
  payload: Pick<Location, "name">,
): Promise<Location> {
  const { data } = await axios.post<{
    success: boolean;
    data: Location;
  }>("/api/locations", payload);

  return data.data;
}

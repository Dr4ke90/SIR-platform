import axios from "axios";
import type { Location } from "../../types/location.type";

export async function fetchAllLocations() {
  const { data } = await axios.get<{data: Location[]}>("/api/locations");
  return data.data;
}

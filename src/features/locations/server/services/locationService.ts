import { randomUUID } from "node:crypto";
import * as repo from "../repositories/locationRepo";

export const getLocation = repo.get;

export const listLocations = repo.list;

export async function saveLocation(name: unknown, id?: string) {
  // Validăm denumirea locației.
  if (typeof name !== "string" || !name.trim() || name.length > 120) {
    return null;
  }

  // Generăm un identificator doar pentru locațiile noi.
  const locationId = id ?? randomUUID();
  const locationName = name.trim();

  const saved = await repo.save(locationName, locationId, id === undefined);

  if (!saved) return null;

  // Returnăm datele necesare selectării automate în formular.
  return {
    id: locationId,
    name: locationName,
  };
}

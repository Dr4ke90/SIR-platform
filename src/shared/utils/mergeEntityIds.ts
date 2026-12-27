// Reprezentarea minimală a unei entități identificate prin ID.
interface EntityId {
  id: string;
}

// Combinăm identificatorii proveniți din mai multe surse
// și eliminăm duplicatele, păstrând ordinea primei apariții.
export function mergeEntityIds(
  ...sources: ReadonlyArray<ReadonlyArray<EntityId>>
): string[] {
  const ids = new Set<string>();

  for (const source of sources) {
    for (const entity of source) {
      // Ignorăm identificatorii invalizi din datele istorice.
      if (typeof entity.id !== "string") {
        continue;
      }

      const id = entity.id.trim();

      if (id) {
        ids.add(id);
      }
    }
  }

  return Array.from(ids);
}

// Contractul minimal al unei entități identificabile.
interface EntityWithId {
  id: string;
}

// Proiecția permite exclusiv proprietățile tipului solicitat.
// Identificatorul intern MongoDB este întotdeauna exclus.
type EntityProjection<T extends EntityWithId> = {
  _id: 0;
} & {
  [K in Exclude<keyof T, "_id">]-?: 1;
};

// Contractul minimal necesar interogării unui model Mongoose.
interface EntityLookupModel {
  find(
    filter: {
      id: { $in: string[] };
      kind?: string;
    },
    projection: Record<string, 0 | 1>,
  ): {
    lean<T>(): {
      exec(): Promise<T>;
    };
  };
}

// Configurația opțională pentru colecțiile istorice.
interface LegacyLookup {
  model: EntityLookupModel;
  kind: string;
}

// Configurația interogării generice.
interface FindEntitiesByIdsOptions<T extends EntityWithId> {
  ids: readonly string[];
  model: EntityLookupModel;
  projection: EntityProjection<T>;
  legacy?: LegacyLookup;
}

/**
 * Încarcă exclusiv entitățile solicitate după identificatori.
 * Permite interogarea opțională a unei colecții istorice.
 */
export async function findEntitiesByIds<T extends EntityWithId>({
  ids,
  model,
  projection,
  legacy,
}: FindEntitiesByIdsOptions<T>): Promise<T[]> {
  // Normalizăm identificatorii și eliminăm duplicatele.
  const uniqueIds = new Set<string>();

  for (const value of ids) {
    if (typeof value !== "string") {
      continue;
    }

    const id = value.trim();

    if (id) {
      uniqueIds.add(id);
    }
  }

  // Evităm complet accesarea bazei de date
  // atunci când nu există identificatori valizi.
  if (uniqueIds.size === 0) {
    return [];
  }

  // Construim filtrul comun pentru colecțiile interogate.
  const filter = {
    id: {
      $in: Array.from(uniqueIds),
    },
  };

  // Pregătim interogarea pentru colecția principală.
  const currentQuery = model.find(filter, projection).lean<T[]>().exec();

  // Entitățile fără date istorice necesită o singură interogare.
  if (!legacy) {
    return currentQuery;
  }

  // Executăm în paralel interogările independente
  // pentru colecția principală și cea istorică.
  const [current, previous] = await Promise.all([
    currentQuery,

    legacy.model
      .find(
        {
          ...filter,
          kind: legacy.kind,
        },
        projection,
      )
      .lean<T[]>()
      .exec(),
  ]);

  // Eliminăm duplicatele dintre cele două colecții.
  // Înregistrările actuale au prioritate față de cele istorice.
  const entities = new Map<string, T>();

  for (const entity of previous) {
    entities.set(entity.id, entity);
  }

  for (const entity of current) {
    entities.set(entity.id, entity);
  }

  return Array.from(entities.values());
}

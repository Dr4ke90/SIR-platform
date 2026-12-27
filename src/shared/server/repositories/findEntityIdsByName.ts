import { buildNameFilter } from "@/shared/server/filters/buildNameFilter";
import { mergeEntityIds } from "@/shared/utils/mergeEntityIds";

// Reprezentarea minimală a documentelor returnate de MongoDB.
interface EntityId {
  id: string;
}

// Contractul minimal necesar pentru interogarea modelelor Mongoose.
interface EntityLookupModel {
  find(
    filter: {
      name: {
        $regex: string;
        $options: string;
      };
      kind?: string;
    },
    projection: {
      _id: 0;
      id: 1;
    },
  ): {
    lean<T>(): {
      exec(): Promise<T>;
    };
  };
}

// Configurația necesară identificării entităților după denumire.
interface FindEntityIdsByNameOptions {
  name: string;
  model: EntityLookupModel;
  legacyModel: EntityLookupModel;
  kind: string;
}

// Proiecția comună tuturor interogărilor după denumire.
const ENTITY_ID_PROJECTION = {
  _id: 0,
  id: 1,
} as const;

// Identificăm entitățile după denumire în colecția actuală
// și în colecția istorică, returnând exclusiv ID-urile unice.
export async function findEntityIdsByName({
  name,
  model,
  legacyModel,
  kind,
}: FindEntityIdsByNameOptions): Promise<string[]> {
  const filter = buildNameFilter(name);

  // Evităm interogarea colecțiilor pentru o căutare goală.
  if (!filter) {
    return [];
  }

  // Executăm în paralel cele două interogări independente.
  const [current, previous] = await Promise.all([
    model.find(filter, ENTITY_ID_PROJECTION).lean<EntityId[]>().exec(),

    legacyModel
      .find({ ...filter, kind }, ENTITY_ID_PROJECTION)
      .lean<EntityId[]>()
      .exec(),
  ]);

  // Normalizăm identificatorii și eliminăm duplicatele.
  return mergeEntityIds(current, previous);
}

import "server-only";

import type { ClientSession, PipelineStage } from "mongoose";

import MovementModel from "@/features/movements/server/models/movement.model";

import type { MovementDocument } from "@/features/movements/types/movement.type";
import { buildMovementFilter } from "@/features/movements/server/filters/buildMovementFilter";

import { movementListProjection } from "@/features/movements/server/projections/movementListProjection";
import { getLastSequence } from "@/infrastructure/counters/repositories/getLastSequence";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import type { MovementType } from "@/features/movements/types/movement.type";
import type {
  MovementQuery,
  MovementQueryResult,
} from "@/features/movements/types/movementQuery.type";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

// Structura internă returnată de agregarea MongoDB.
interface MovementAggregationResult {
  data: MovementListItem[];
  metadata: {
    total: number;
  }[];
}

// Salvăm procesul-verbal în cadrul tranzacției curente.
export async function createMovement(
  data: MovementDocument,
  session: ClientSession,
): Promise<void> {
  const movement = new MovementModel(data);

  await movement.save({ session });
}

// Returnăm procesul-verbal după identificatorul documentului.
export async function getMovementById(
  id: string,
  session?: ClientSession,
): Promise<MovementDocument | null> {
  const query = MovementModel.findOne({ id }).select("-_id -__v");

  // Atașăm sesiunea dacă citirea face parte dintr-o tranzacție.
  if (session) {
    query.session(session);
  }

  return query.lean<MovementDocument | null>().exec();
}

// Returnăm procesul-verbal după identificatorul unic
// al operațiunii care a generat documentul.
export async function getMovementByOperationId(
  operationId: string,
  session?: ClientSession,
): Promise<MovementDocument | null> {
  const query = MovementModel.findOne({ operationId }).select("-_id -__v");

  // Atașăm sesiunea dacă citirea face parte dintr-o tranzacție.
  if (session) {
    query.session(session);
  }

  return query.lean<MovementDocument | null>().exec();
}

// Returnăm lista paginată a proceselor-verbale,
// aplicând filtrele și sortarea primite.
export async function getMovements(
  query: MovementQuery,
): Promise<MovementQueryResult> {
  const {
    filters,
    page,
    pageSize,
    sortBy = "date",
    sortDirection = "desc",
  } = query;

  // Construim condițiile de filtrare.
  const filter = buildMovementFilter(filters);

  // Calculăm numărul documentelor care trebuie omise.
  const skip = (page - 1) * pageSize;

  // Convertim direcția de sortare în formatul MongoDB.
  const direction = sortDirection === "asc" ? 1 : -1;

  // Limităm sortarea la câmpurile acceptate.
  const sortField = sortBy === "id" || sortBy === "createdAt" ? sortBy : "date";

  // Folosim identificatorul intern ca al doilea criteriu
  // pentru a asigura o paginare stabilă.
  const sort: Record<string, 1 | -1> = {
    [sortField]: direction,
    _id: direction,
  };

  // Construim etapele agregării MongoDB.
  const pipeline: PipelineStage[] = [
    // Aplicăm filtrele înainte de sortare și paginare.
    {
      $match: filter,
    },

    // Sortăm documentele conform criteriului selectat.
    {
      $sort: sort,
    },

    // Obținem rezultatele paginate și numărul total
    // de documente care îndeplinesc filtrele.
    {
      $facet: {
        data: [
          {
            $skip: skip,
          },
          {
            $limit: pageSize,
          },

          // Returnăm doar informațiile necesare tabelului.
          movementListProjection,
        ],

        metadata: [
          {
            $count: "total",
          },
        ],
      },
    },
  ];

  // Executăm agregarea.
  const [result] =
    await MovementModel.aggregate<MovementAggregationResult>(pipeline).exec();

  // Tratăm situația în care nu există rezultate.
  const data = result?.data ?? [];
  const total = result?.metadata[0]?.total ?? 0;

  // Construim răspunsul paginat.
  return {
    data,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

// Returnăm istoricul paginat al proceselor-verbale
// în care a fost inclus echipamentul specificat.
export async function getMovementsByEquipmentId(
  equipmentId: string,
  query: MovementQuery,
): Promise<MovementQueryResult> {
  const id = equipmentId.trim();

  // Prevenim returnarea tuturor documentelor
  // atunci când identificatorul echipamentului lipsește.
  if (!id) {
    throw new Error("Identificatorul echipamentului este obligatoriu.");
  }

  return getMovements({
    ...query,

    // Păstrăm filtrele suplimentare și impunem identificatorul
    // echipamentului pentru care solicităm istoricul.
    filters: {
      ...query.filters,
      equipmentId: id,
    },
  });
}

// Identificăm ultimul număr utilizat pentru tipul de mișcare solicitat.
export async function getLastMovementSequence(
  type: MovementType,
  session?: ClientSession,
): Promise<number> {
  const prefix = MOVEMENT_TYPES[type].prefix;

  return getLastSequence(MovementModel, prefix, session);
}

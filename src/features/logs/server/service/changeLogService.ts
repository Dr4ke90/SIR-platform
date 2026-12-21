import { randomUUID } from "node:crypto";
import type { ClientSession } from "mongoose";

import * as changeLogRepo from "@/features/logs/server/repo/changeLogRepo";
import { getUserNamesByIds } from "@/features/users/server/repositories/usersRepo";
import type {
  ChangeLog,
  CreateChangeLogInput,
  GetChangeLogsParams,
  ChangeLogResponse,
  ChangeLogItem,
} from "@/features/logs/types/changeLog.type";

// Generează un identificator unic pentru o operațiune.
// Același identificator poate fi utilizat pentru mai multe entități.
export function generateOperationId(): string {
  return randomUUID();
}

// Construiește o înregistrare pentru istoricul modificărilor.
function buildChangeLog(
  input: CreateChangeLogInput,
  modifiedAt: Date,
): ChangeLog {
  return {
    id: randomUUID(),
    operationId: input.operationId,
    entityType: input.entityType,
    entityId: input.entityId,
    userId: input.userId,
    modifiedAt,
    changes: input.changes,
  };
}

// Verificăm dacă operațiunea face parte dintr-o tranzacție activă.
function validateTransaction(session: ClientSession): void {
  if (!session.inTransaction()) {
    throw new Error(
      "Înregistrarea modificărilor necesită o tranzacție activă.",
    );
  }
}

// Înregistrează modificările unei singure entități.
export async function logChanges(
  input: CreateChangeLogInput,
  session: ClientSession,
): Promise<void> {
  // Nu generăm loguri dacă nu există modificări.
  if (input.changes.length === 0) return;

  validateTransaction(session);

  const log = buildChangeLog(input, new Date());

  await changeLogRepo.createChangeLog(log, session);
}

// Înregistrează modificările mai multor entități.
export async function logManyChanges(
  inputs: CreateChangeLogInput[],
  session: ClientSession,
): Promise<void> {
  // Eliminăm entitățile care nu au suferit modificări.
  const validInputs = inputs.filter((input) => input.changes.length > 0);

  if (validInputs.length === 0) return;

  validateTransaction(session);

  // Toate modificările din lot primesc aceeași dată.
  const modifiedAt = new Date();

  const logs = validInputs.map((input) => buildChangeLog(input, modifiedAt));

  await changeLogRepo.createManyChangeLogs(logs, session);
}

// Returnează istoricul paginat al modificărilor unei entități.
// Accesul la entitate trebuie verificat înainte de apelarea serviciului.
export async function getChangeLogs({
  entityType,
  entityId,
  page,
  pageSize,
}: GetChangeLogsParams): Promise<ChangeLogResponse> {
  // Validăm parametrii de paginare.
  if (!Number.isSafeInteger(page) || page < 1) {
    throw new RangeError("Numărul paginii este invalid.");
  }

  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new RangeError("Dimensiunea paginii este invalidă.");
  }

  // Citim în paralel înregistrările și numărul total de modificări.
  const [logs, total] = await Promise.all([
    changeLogRepo.getChangeLogsByEntity(entityType, entityId, page, pageSize),
    changeLogRepo.countChangeLogsByEntity(entityType, entityId),
  ]);

  // Calculăm numărul total de pagini.
  const totalPages = Math.ceil(total / pageSize);

  // Extragem identificatorii unici ai autorilor modificărilor.
  const authorIds = [...new Set(logs.map((log) => log.userId))];

  // Citim numele tuturor autorilor printr-o singură interogare.
  const authors = await getUserNamesByIds(authorIds);

  // Construim un dicționar pentru identificarea rapidă a autorilor.
  const authorsMap = new Map(authors.map((author) => [author.id, author.name]));

  // Transformăm documentele în structura necesară interfeței.
  const items: ChangeLogItem[] = logs.map((log) => ({
    id: log.id,
    operationId: log.operationId,
    authorName: authorsMap.get(log.userId) ?? null,
    modifiedAt: log.modifiedAt.toISOString(),
    changes: log.changes.map((change) => ({
      field: change.field,
      oldValue: change.oldValue,
      newValue: change.newValue,
    })),
  }));

  // Returnăm înregistrările împreună cu informațiile de paginare.
  return {
    items,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
      hasNextPage: page < totalPages,
    },
  };
}

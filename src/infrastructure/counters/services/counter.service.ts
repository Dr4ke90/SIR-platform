import type { ClientSession } from "mongoose";

import {
  getCurrentSequence,
  incrementSequence,
} from "@/infrastructure/counters/repositories/counter.repository";

// Formatează identificatorul documentului folosind prefixul
// și numărul minim de cifre configurat.
export function formatDocumentId(
  prefix: string,
  sequence: number,
  padding: number = 4,
): string {
  if (!prefix.trim()) {
    throw new Error("Prefixul documentului este obligatoriu.");
  }

  if (!Number.isSafeInteger(sequence) || sequence < 1) {
    throw new Error("Numărul documentului este invalid.");
  }

  if (!Number.isInteger(padding) || padding < 1 || padding > 20) {
    throw new Error("Lungimea identificatorului este invalidă.");
  }

  return `${prefix.trim()}${String(sequence).padStart(padding, "0")}`;
}

// Previzualizează următorul identificator disponibil.
// Operația nu modifică și nu rezervă numărul contorului.
export async function previewDocumentId(
  counterId: string,
  prefix: string,
  padding: number = 4,
): Promise<string> {
  const sequence = await getCurrentSequence(counterId);

  if (sequence === null) {
    throw new Error(`Contorul "${counterId}" nu este inițializat.`);
  }

  return formatDocumentId(prefix, sequence + 1, padding);
}

// Alocă identificatorul definitiv în tranzacția de salvare
// a documentului și a modificărilor asociate.
export async function allocateDocumentId(
  counterId: string,
  prefix: string,
  session: ClientSession,
  padding: number = 4,
): Promise<string> {
  if (!session.inTransaction()) {
    throw new Error("Alocarea identificatorului necesită o tranzacție activă.");
  }

  const sequence = await incrementSequence(counterId, session);

  return formatDocumentId(prefix, sequence, padding);
}

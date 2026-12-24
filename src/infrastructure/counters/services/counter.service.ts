import type { ClientSession } from "mongoose";

import {
  getCurrentSequence,
  incrementSequence,
  initializeSequence,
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
// Previzualizăm următorul identificator disponibil.
// Operația nu modifică și nu rezervă numărul contorului.
export async function previewDocumentId(
  counterId: string,
  prefix: string,
  padding: number = 4,
  resolveInitialSequence?: () => Promise<number>,
): Promise<string> {
  // Verificăm dacă există deja un contor inițializat.
  let sequence = await getCurrentSequence(counterId);

  // Determinăm valoarea inițială doar dacă lipsește contorul.
  if (sequence === null) {
    if (!resolveInitialSequence) {
      throw new Error(`Contorul "${counterId}" nu este inițializat.`);
    }

    sequence = await resolveInitialSequence();
  }

  // Validăm valoarea înainte de generarea identificatorului.
  if (
    !Number.isSafeInteger(sequence) ||
    sequence < 0 ||
    sequence >= Number.MAX_SAFE_INTEGER
  ) {
    throw new Error("Numărul documentului este invalid.");
  }

  // Generăm următorul identificator fără incrementarea contorului.
  return formatDocumentId(prefix, sequence + 1, padding);
}

// Alocă identificatorul definitiv în tranzacția de salvare
// a documentului și a modificărilor asociate.
// Alocăm identificatorul definitiv în tranzacția de salvare.
export async function allocateDocumentId(
  counterId: string,
  prefix: string,
  session: ClientSession,
  padding: number = 4,
  resolveInitialSequence?: (session: ClientSession) => Promise<number>,
): Promise<string> {
  // Numerotarea definitivă necesită o tranzacție activă.
  if (!session.inTransaction()) {
    throw new Error("Alocarea identificatorului necesită o tranzacție activă.");
  }

  // Verificăm existența contorului atunci când este permisă
  // inițializarea automată.
  if (resolveInitialSequence) {
    const currentSequence = await getCurrentSequence(counterId, session);

    if (currentSequence === null) {
      // Determinăm ultimul număr utilizat în documentele existente.
      const initialSequence = await resolveInitialSequence(session);

      // Inițializăm contorul în aceeași tranzacție.
      await initializeSequence(counterId, initialSequence, session);
    }
  }

  // Incrementăm atomic contorul.
  const sequence = await incrementSequence(counterId, session);

  // Formatăm identificatorul definitiv al documentului.
  return formatDocumentId(prefix, sequence, padding);
}

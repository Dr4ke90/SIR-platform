import mongoose from "mongoose";

import { inventory } from "@/features/permissions/policy";

import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";

import { setAssignmentMode } from "@/features/equipment/server/services/setAssignmentModeService";

import { StockError } from "@/features/stockrooms/server/services/stockroomService";

// Stabilim modul de alocare pentru unul sau mai multe echipamente.
export async function POST(request: Request) {
  // Verificăm autentificarea și permisiunea de editare.
  const actor = await requirePermission(inventory, "edit");

  if (actor instanceof Response) {
    return actor;
  }

  // Operațiunea de clasificare inițială este rezervată administratorilor.
  if (actor.role !== "admin") {
    return forbidden();
  }

  // Citim corpul cererii înainte de deschiderea sesiunii MongoDB.
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: "Corpul cererii conține date JSON invalide.",
      },
      { status: 400 },
    );
  }

  try {
    // Deschidem sesiunea MongoDB pentru operațiunea în masă.
    const session = await mongoose.startSession();

    try {
      // Actualizarea echipamentelor, istoricul și logurile
      // trebuie confirmate împreună.
      const result = await session.withTransaction(() =>
        setAssignmentMode(actor, body, session),
      );

      // Returnăm rezultatul numai după confirmarea tranzacției.
      return Response.json(result, { status: 200 });
    } finally {
      // Eliberăm sesiunea indiferent de rezultatul operațiunii.
      await session.endSession();
    }
  } catch (error) {
    // Erorile de validare și regulile de business.
    if (error instanceof RangeError || error instanceof StockError) {
      return Response.json(
        {
          error: error.message,
        },
        { status: 400 },
      );
    }

    // Nu expunem detalii tehnice sau informații interne.
    return Response.json(
      {
        error: "Stabilirea modului de alocare a eșuat.",
      },
      { status: 500 },
    );
  }
}

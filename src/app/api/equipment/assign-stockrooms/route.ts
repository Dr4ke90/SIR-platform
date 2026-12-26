import mongoose from "mongoose";

import { inventory } from "@/features/permissions/policy";
import { EquipmentOwnershipError } from "@/features/equipment/utils/resolveOwnerDepartment";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";

import { assignStockroom } from "@/features/equipment/server/services/assignStockroomService";

import { StockError } from "@/features/stockrooms/server/services/stockroomService";

// Preluăm unul sau mai multe echipamente în gestiune.
export async function POST(request: Request) {
  // Verificăm autentificarea și permisiunea de editare.
  const actor = await requirePermission(inventory, "edit");

  if (actor instanceof Response) {
    return actor;
  }

  // Preluarea inițială este rezervată administratorilor.
  if (actor.role !== "admin") {
    return forbidden();
  }

  // Citim datele înainte de deschiderea sesiunii MongoDB.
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
      // trebuie confirmate în aceeași tranzacție.
      const result = await session.withTransaction(() =>
        assignStockroom(actor, body, session),
      );

      // Returnăm rezultatul numai după confirmarea tranzacției.
      return Response.json(result, { status: 200 });
    } finally {
      // Eliberăm sesiunea indiferent de rezultatul operațiunii.
      await session.endSession();
    }
  } catch (error) {
    // Returnăm mesajele controlate de regulile de business.
    if (
      error instanceof StockError ||
      error instanceof EquipmentOwnershipError
    ) {
      return Response.json(
        {
          error: error.message,
        },
        { status: 400 },
      );
    }

    // Gestionăm erorile de validare a datelor primite.
    if (error instanceof RangeError) {
      return Response.json(
        {
          error: "Datele preluării în gestiune sunt invalide.",
        },
        { status: 400 },
      );
    }

    // Înregistrăm categoria erorii tehnice doar pe server.
    console.error("[assign-stockroom] Operațiune eșuată", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });

    // Nu expunem informații interne către client.
    return Response.json(
      {
        error: "Preluarea în gestiune a eșuat din cauza unei erori interne.",
      },
      { status: 500 },
    );
  }
}

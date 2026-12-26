import mongoose from "mongoose";
import { inventory } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import { changeStatus } from "@/features/equipment/server/services/equipmentStatusService";
import { StockError } from "@/features/stockrooms/server/services/stockroomService";

import { EquipmentOwnershipError } from "@/features/equipment/utils/resolveOwnerDepartment";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await requirePermission(inventory, "edit");
  if (actor instanceof Response) return actor;
  const { id } = await context.params;

  // Validăm corpul cererii înainte de deschiderea sesiunii MongoDB.
  let body: Record<string, unknown>;

  try {
    const payload: unknown = await request.json();

    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return Response.json(
        { error: "Corpul cererii trebuie să fie un obiect JSON." },
        { status: 400 },
      );
    }

    body = payload as Record<string, unknown>;
  } catch {
    return Response.json(
      { error: "Corpul cererii conține date JSON invalide." },
      { status: 400 },
    );
  }

  const session = await mongoose.startSession();

  try {
    await session.withTransaction(() => changeStatus(actor, id, body, session));
    return Response.json({ success: true });
  } catch (error) {
    // Transmitem exclusiv mesajele controlate de regulile de business.
    if (
      error instanceof StockError ||
      error instanceof EquipmentOwnershipError
    ) {
      return Response.json({ error: error.message }, { status: 400 });
    }

    // Înregistrăm categoria erorii tehnice doar pe server.
    console.error("[equipment-status] Operațiune eșuată", {
      errorType: error instanceof Error ? error.name : "UnknownError",
    });

    // Evităm expunerea informațiilor interne.
    return Response.json(
      {
        error: "Schimbarea statusului a eșuat din cauza unei erori interne.",
      },
      { status: 500 },
    );
  } finally {
    await session.endSession();
  }
}

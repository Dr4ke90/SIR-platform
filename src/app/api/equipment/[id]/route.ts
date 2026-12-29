import { can, device, inventory } from "@/features/permissions/policy";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { readEquipmentById } from "@/features/equipment/server/services/equipmentService";
import { handleEquipmentUpdate } from "@/features/equipment/server/handlers/handleEquipmentUpdate";
import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";
import { enrichEquipmentDetails } from "@/features/equipment/server/services/equipmentDetailsService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Verificăm accesul general la inventar.
  const sessionUser = await requirePermission(inventory, "view");

  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  // Citim exclusiv echipamentul solicitat.
  const equipment = await readEquipmentById(id);

  if (!equipment) {
    return NextResponse.json(
      { error: "Echipamentul nu a fost găsit." },
      { status: 404 },
    );
  }

  // Verificăm accesul la categoria echipamentului.
  if (!can(sessionUser, device(equipment), "view")) {
    return forbidden();
  }

  // Completăm informațiile relaționale și comerciale.
  const enriched = await enrichEquipmentDetails(sessionUser, equipment);

  // Pregătim istoricul operațional pentru afișare.
  const [data] = await prepareEquipmentHistory([enriched], sessionUser);

  return NextResponse.json({ data });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Verificăm autentificarea și permisiunea de editare.
  const sessionUser = await requirePermission(inventory, "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  // Actualizăm echipamentul și înregistrăm modificările.
  return handleEquipmentUpdate(req, id, sessionUser);
}

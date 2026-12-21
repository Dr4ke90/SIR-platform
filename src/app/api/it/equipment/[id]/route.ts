import { can, device, inventory } from "@/features/permissions/policy";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { readEquipmentById } from "@/features/equipment/server/services/equipmentService";
import { handleEquipmentUpdate } from "@/features/equipment/server/handlers/handleEquipmentUpdate";
import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission(inventory, "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const equipment = await readEquipmentById(id);

  if (!equipment)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (!can(sessionUser, device(equipment))) return forbidden();
  // Pregătim istoricul echipamentului individual.
  const [data] = await prepareEquipmentHistory([equipment], sessionUser);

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

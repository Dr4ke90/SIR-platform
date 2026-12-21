import { NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/features/permissions/server/requirePermission";

import { readTabletById } from "@/features/equipment/server/services/tabletService";
import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";
import { handleEquipmentUpdate } from "@/features/equipment/server/handlers/handleEquipmentUpdate";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("tablets", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const equipment = await readTabletById(id);

  if (!equipment)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Pregătim istoricul echipamentului individual.
  const [data] = await prepareEquipmentHistory([equipment], sessionUser);

  return NextResponse.json({ data });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  // Verificăm permisiunea de editare a tabletelor.
  const sessionUser = await requirePermission("tablets", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  // Restricționăm actualizarea la categoria tabletelor.
  return handleEquipmentUpdate(req, id, sessionUser, "tablets");
}

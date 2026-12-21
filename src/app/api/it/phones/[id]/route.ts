import { NextRequest, NextResponse } from "next/server";

import { requirePermission } from "@/features/permissions/server/requirePermission";

import { readMobilePhoneById } from "@/features/equipment/server/services/mobilePhoneService";

import { handleEquipmentUpdate } from "@/features/equipment/server/handlers/handleEquipmentUpdate";

import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("phones", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const equipment = await readMobilePhoneById(id);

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
  // Verificăm permisiunea de editare a telefoanelor.
  const sessionUser = await requirePermission("phones", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  // Restricționăm actualizarea la categoria telefoanelor.
  return handleEquipmentUpdate(req, id, sessionUser, "phones");
}

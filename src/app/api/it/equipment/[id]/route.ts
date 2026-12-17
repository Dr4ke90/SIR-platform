import { editable } from "@/features/permissions/server/deviceAccess";
import { can, device, inventory } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  readEquipmentById,
  updateEquipment,
} from "@/features/equipment/server/services/equipmentService";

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
  return NextResponse.json({ data: equipment });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission(inventory, "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  if (!id || id === "undefined") {
    return NextResponse.json({ error: "ID invalid" }, { status: 400 });
  }

  let body;

  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Body lipsă sau JSON invalid" },
      { status: 400 },
    );
  }

  const stored = await readEquipmentById(id);
  if (!stored) return new Response(null, { status: 404 });
  if (!editable(sessionUser, stored, body)) return forbidden();
  const updated = await updateEquipment(id, body);

  if (!updated) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ data: updated });
}

import { editable } from "@/features/permissions/server/deviceAccess";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { readTabletById, updateTablet } from "@/features/equipment/server/services/tabletService";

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

  return NextResponse.json({ data: equipment });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("tablets", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const body = await req.json();

  const { id } = await params;

  if (!id || id === "undefined") {
    return NextResponse.json({ error: "ID invalid" }, { status: 400 });
  }

  const stored = await readTabletById(id);
  if (!stored) return new Response(null, { status: 404 });
  if (!editable(sessionUser, stored, body)) return forbidden();
  const updated = await updateTablet(id, body);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

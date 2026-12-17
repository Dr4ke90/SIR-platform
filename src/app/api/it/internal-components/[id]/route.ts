import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import InternalComponentModel from "@/features/equipment/server/models/internalComponents.model";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("components", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const equipment = await InternalComponentModel.findOne({ id });

  if (!equipment)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: equipment });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("components", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  const body = await req.json();

  const updated = await InternalComponentModel.findOneAndUpdate({ id }, body, {
    returnDocument: "after",
  });

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("components", "delete");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const deleted = await InternalComponentModel.findOneAndDelete({
    id,
  });

  if (!deleted)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: { id } });
}

import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as returnService from "@/features/returns/server/services/returnService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("returns", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const returnSheet = await returnService.readReturnSheetDetails(id);

  if (!returnSheet)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: returnSheet });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("returns", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  const body = await req.json();

  const updated = await returnService.updateReturnDetails(id, body);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

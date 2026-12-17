import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  getHandoverDetails,
  updateHandoverDetails,
} from "@/features/handovers/server/services/handoverService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("handovers", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  try {
    const data = await getHandoverDetails(id);

    return NextResponse.json({ data });
  } catch (error: any) {
    console.error(`Error fetching handover ${error.message}`);

    const status = error.statusCode || 500;
    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status },
    );
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("handovers", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  try {
    const body = await req.json();

    const updatedData = await updateHandoverDetails(id, body);

    return NextResponse.json({ data: updatedData });
  } catch (error: any) {
    console.error(`Update error for ID ${id}: ${error.message}`);

    const status = error.statusCode || 400;
    return NextResponse.json(
      { error: error.message || "Failed to update handover sheet" },
      { status },
    );
  }
}

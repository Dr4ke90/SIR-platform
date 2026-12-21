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
  } catch (error) {
    const status = error instanceof Error && "statusCode" in error && error.statusCode === 404 ? 404 : 400;
    return NextResponse.json({error: "Operația nu a putut fi efectuată."}, {status});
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
    const input = await req.json();
    // Corecțiile de custodie necesită o mișcare nouă.
    if (!Array.isArray(input.notes)) return NextResponse.json({error:"Se pot edita doar notițele."},{status:400});
    const body = { notes: input.notes };

    const updatedData = await updateHandoverDetails(id, body);

    return NextResponse.json({ data: updatedData });
  } catch (error) {
    const status = error instanceof Error && "statusCode" in error && error.statusCode === 404 ? 404 : 400;
    return NextResponse.json({error: "Operația nu a putut fi efectuată."}, {status});
  }
}

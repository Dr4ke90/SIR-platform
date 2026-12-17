import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as requirementRepo from "@/features/requirements/server/repositories/requirementRepo";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("requirements", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const requirement = await requirementRepo.getRequirementById(id);

  if (!requirement)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: requirement });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("requirements", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  console.log("AICI AJUNGE?", id);

  const payload = await req.json();
  console.log("PAYLOAD UPDATE", payload);

  const updated = await requirementRepo.updateRequirementById(id, payload);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

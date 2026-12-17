import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as projectRepo from "@/features/projects/server/repositories/projectRepo";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("projects", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const project = await projectRepo.getProjectById(id);

  if (!project)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: project });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("projects", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;
  const body = await req.json();

  const updated = await projectRepo.updateProjectById(id, body);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

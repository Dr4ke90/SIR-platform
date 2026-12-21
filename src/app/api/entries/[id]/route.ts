import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as entryService from "@/features/entries/server/services/entriesService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("entries", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const entry = await entryService.readEntryById(id);

  if (!entry) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: entry });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("entries", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const input = await req.json();
  // Lotul și gestiunea sunt stabilite la recepție.
  const payload = Object.fromEntries(Object.entries(input).filter(([key]) =>
    ["type","sn","date","vendor","requirementId","notes"].includes(key)));
  const { id } = await params;

  const updated = await entryService.updateEntry(id, payload);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

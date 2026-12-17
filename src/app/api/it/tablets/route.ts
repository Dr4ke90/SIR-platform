import { device } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { readAllTablets, addTablet } from "@/features/equipment/server/services/tabletService";

export async function GET() {
  const sessionUser = await requirePermission("tablets", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const tablets = await readAllTablets();

    return NextResponse.json({ data: tablets });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch tablets" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("tablets", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();
    if (!body || typeof body.id !== "string" || device({ id: body.id }) !== "tablets") return forbidden();

    const newEmployee = await addTablet(body);

    return NextResponse.json({ data: newEmployee });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new tablet" },
      { status: 500 },
    );
  }
}

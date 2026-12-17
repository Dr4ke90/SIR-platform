import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as requirmentService from "@/features/requirements/server/services/requirementService";

export async function GET(req: NextRequest) {
  const sessionUser = await requirePermission("requirements", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const requirements = await requirmentService.readAllRequirements();

    return NextResponse.json({ data: requirements });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch requirements" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("requirements", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    const [newRequirement] = await requirmentService.addRequirement(body);

    return NextResponse.json({ data: newRequirement });
  } catch (error) {
    console.error("Eroare severă la server:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

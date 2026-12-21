import { StockError } from "@/features/stockrooms/server/services/stockroomService";
import { can, device } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as returnService from "@/features/returns/server/services/returnService";

export async function GET() {
  const sessionUser = await requirePermission("returns", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const returnSheets = await returnService.readAllRetunnSheets();

    return NextResponse.json({ data: returnSheets });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch return sheets" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("returns", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();
    // Transferul custodiei se autorizează și pentru categoria fiecărui bun.
    if (!Array.isArray(body?.eqList) || !body.eqList.every((id: unknown) =>
      typeof id === "string" && /^(CIT|CTM|CTB)/.test(id) && can(sessionUser, device({ id }), "edit")
    )) return forbidden();

    const newReturn = await returnService.processReturn(body, sessionUser);

    return NextResponse.json({ data: newReturn });
  } catch (error) {
    return NextResponse.json({ error: error instanceof StockError ? error.message : "Documentul nu a fost salvat." }, { status: 400 });
  }
}

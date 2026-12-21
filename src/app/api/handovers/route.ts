import { StockError } from "@/features/stockrooms/server/services/stockroomService";
import { can, device } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { getHandoversList, processHandover } from "@/features/handovers/server/services/handoverService";

export async function GET() {
  const sessionUser = await requirePermission("handovers", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const data = await getHandoversList();

    return NextResponse.json(data);
  } catch (error) {
    const status = error instanceof Error && "statusCode" in error && error.statusCode === 404 ? 404 : 400;
    return NextResponse.json({error: "Operația nu a putut fi efectuată."}, {status});
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("handovers", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();
    // Transferul custodiei se autorizează și pentru categoria fiecărui bun.
    if (!Array.isArray(body?.eqList) || !body.eqList.every((id: unknown) =>
      typeof id === "string" && /^(CIT|CTM|CTB)/.test(id) && can(sessionUser, device({ id }), "edit")
    )) return forbidden();

    const result = await processHandover(body, sessionUser);

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof StockError ? error.message : "Documentul nu a fost salvat." }, { status: 400 });
  }
}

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
  } catch (error: any) {
    console.error("GET Handover Sheets Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch handover sheets" },
      { status: 500 },
    );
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

    const result = await processHandover(body);

    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error: any) {
    console.error("Handover Error:", error.message);

    const status = error.message.includes("nu a fost găsit") ? 404 : 400;

    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status },
    );
  }
}

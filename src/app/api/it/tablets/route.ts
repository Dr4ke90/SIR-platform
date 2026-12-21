import { received } from "@/features/equipment/utils/receive";
import { managedRoom } from "@/features/stockrooms/server/services/stockroomService";
import { device } from "@/features/permissions/policy";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  readAllTablets,
  addTablet,
} from "@/features/equipment/server/services/tabletService";
import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";

export async function GET() {
  const sessionUser = await requirePermission("tablets", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    // Citim tabletele.
    const tablets = await readAllTablets();

    // Pregătim istoricul conform permisiunilor utilizatorului.
    const data = await prepareEquipmentHistory(tablets, sessionUser);

    return NextResponse.json({ data });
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
    if (
      !body ||
      typeof body.id !== "string" ||
      device({ id: body.id }) !== "tablets"
    )
      return forbidden();

    const newEmployee = await addTablet(
      received(
        body,
        (await managedRoom(sessionUser, body.stockroomId)).id,
        sessionUser.id,
      ),
    );

    return NextResponse.json({ data: newEmployee });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new tablet" },
      { status: 500 },
    );
  }
}

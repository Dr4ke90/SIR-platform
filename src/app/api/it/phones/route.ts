import { received } from "@/features/equipment/utils/receive";
import { managedRoom } from "@/features/stockrooms/server/services/stockroomService";
import { device } from "@/features/permissions/policy";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  addMobilePhone,
  readAllMobilePhones,
} from "@/features/equipment/server/services/mobilePhoneService";

import { prepareEquipmentHistory } from "@/features/equipment/server/services/stockHistoryService";

export async function GET() {
  const sessionUser = await requirePermission("phones", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    // Citim telefoanele.
    const mobilePhones = await readAllMobilePhones();

    // Pregătim istoricul conform permisiunilor utilizatorului.
    const data = await prepareEquipmentHistory(mobilePhones, sessionUser);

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
  const sessionUser = await requirePermission("phones", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();
    if (
      !body ||
      typeof body.id !== "string" ||
      device({ id: body.id }) !== "phones"
    )
      return forbidden();

    const newMobilePhone = await addMobilePhone(
      received(
        body,
        (await managedRoom(sessionUser, body.stockroomId)).id,
        sessionUser.id,
      ),
    );

    return NextResponse.json({ data: newMobilePhone });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new tablet" },
      { status: 500 },
    );
  }
}

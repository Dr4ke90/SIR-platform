import { device } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  addMobilePhone,
  readAllMobilePhones,
} from "@/features/equipment/server/services/mobilePhoneService";

export async function GET() {
  const sessionUser = await requirePermission("phones", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const mobilePhones = await readAllMobilePhones();

    return NextResponse.json({ data: mobilePhones });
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
    if (!body || typeof body.id !== "string" || device({ id: body.id }) !== "phones") return forbidden();

    const newMobilePhone = await addMobilePhone(body);

    return NextResponse.json({ data: newMobilePhone });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new tablet" },
      { status: 500 },
    );
  }
}

import { canRegister } from "@/features/permissions/server/deviceAccess";
import { can, device, inventory } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import { addEquipment, readAllEquipments } from "@/features/equipment/server/services/equipmentService";

export async function GET() {
  const sessionUser = await requirePermission(inventory, "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const equipment = await readAllEquipments();

    const data = equipment.filter((item) => can(sessionUser, device(item))).map((item) => ({
      ...item,
      refInvoiceOptions: can(sessionUser, "entries") ? item.refInvoiceOptions : [],
      custodianName: can(sessionUser, "employees") ? item.custodianName : "-",
      projectName: can(sessionUser, "projects") ? item.projectName : "-",
    }));
    return NextResponse.json({ data });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch equipment" },
      { status: error.statusCode || 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission(inventory, "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    if (!canRegister(sessionUser, body)) return forbidden();
    const result = await addEquipment(body);

    return NextResponse.json({ data: result });
  } catch (error: any) {
    console.error(error);
    return NextResponse.json(
      { error: error.message || "Failed to create equipment" },
      { status: error.statusCode || 500 },
    );
  }
}

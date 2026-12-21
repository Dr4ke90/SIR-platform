import { received } from "@/features/equipment/utils/receive";
import { managedRoom } from "@/features/stockrooms/server/services/stockroomService";
import { canRegister } from "@/features/permissions/server/deviceAccess";
import { can, device, inventory } from "@/features/permissions/policy";
import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import {
  addEquipment,
  readAllEquipments,
} from "@/features/equipment/server/services/equipmentService";

import { serializeStockHistory } from "@/features/equipment/server/serializers/serializeStockHistory";

export async function GET() {
  // Verificăm autentificarea și accesul la inventar.
  const sessionUser = await requirePermission(inventory, "view");

  if (sessionUser instanceof Response) return sessionUser;

  try {
    // Citim echipamentele și informațiile asociate.
    const equipment = await readAllEquipments();

    // Calculăm o singură dată permisiunile modulelor asociate.
    const canViewEntries = can(sessionUser, "entries", "view");

    const canViewEmployees = can(sessionUser, "employees", "view");

    const canViewProjects = can(sessionUser, "projects", "view");

    const canViewRequirements = can(sessionUser, "requirements", "view");

    // Filtrăm echipamentele și informațiile asociate
    // în funcție de permisiunile utilizatorului.
    const data = equipment
      .filter((item) => can(sessionUser, device(item), "view"))
      .map((item) => ({
        ...item,

        // Istoricul operațional.
        stockHistory: serializeStockHistory(item.stockHistory, sessionUser),

        // Informații despre achiziție.
        entryId: canViewEntries ? item.entryId : undefined,

        refInvoice: canViewEntries ? item.refInvoice : undefined,

        refInvoiceOptions: canViewEntries ? item.refInvoiceOptions : [],

        purchaseDate: canViewEntries ? item.purchaseDate : null,

        vendorName: canViewEntries ? item.vendorName : null,

        // Informații despre cererea de materiale.
        requirementId: canViewRequirements ? item.requirementId : undefined,

        // Informații despre responsabil.
        custodianName: canViewEmployees ? item.custodianName : "-",

        // Informații despre proiect.
        projectName: canViewProjects ? item.projectName : "-",
      }));

    return NextResponse.json({ data });
  } catch (error) {
    const status =
      error instanceof Error &&
      "statusCode" in error &&
      error.statusCode === 404
        ? 404
        : 400;

    return NextResponse.json(
      { error: "Operația nu a putut fi efectuată." },
      { status },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission(inventory, "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    if (!canRegister(sessionUser, body)) return forbidden();
    const result = await addEquipment(
      received(
        body,
        (await managedRoom(sessionUser, body.stockroomId)).id,
        sessionUser.id,
      ),
    );

    return NextResponse.json({ data: result });
  } catch (error) {
    const status =
      error instanceof Error &&
      "statusCode" in error &&
      error.statusCode === 404
        ? 404
        : 400;
    return NextResponse.json(
      { error: "Operația nu a putut fi efectuată." },
      { status },
    );
  }
}

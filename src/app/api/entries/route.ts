import { StockError } from "@/features/stockrooms/server/services/stockroomService";
import { can } from "@/features/permissions/policy";
import { canRegister } from "@/features/permissions/server/deviceAccess";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as entryService from "@/features/entries/server/services/entriesService";

export async function GET() {
  const sessionUser = await requirePermission("entries", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const entries = await entryService.readAllEntries();

    const data = can(sessionUser, "requirements") ? entries : entries.map((row) => ({ ...row, rqOptions: [] }));
    return NextResponse.json({ data });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch entries" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("entries", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const formData = await req.formData();

    const entryData = JSON.parse(formData.get("entry") as string);
    const entryPDF = formData.get("pdf") as File | null;
    const itemsData = JSON.parse(formData.get("items") as string);

    // O intrare creează și bunurile din lot.
    if (!Array.isArray(itemsData) || !itemsData.every((item) => canRegister(sessionUser, item))) return forbidden();

    let buffer: Buffer | undefined = undefined;
    if (entryPDF) {
      if (typeof entryData?.sn !== "string" || !/^[A-Za-z0-9_-]+$/.test(entryData.sn)) {
        return NextResponse.json({ error: "Serie invalidă." }, { status: 400 });
      }
      buffer = Buffer.from(await entryPDF.arrayBuffer());
    }

    const newEntry = await entryService.processEntryData({
      actor: sessionUser, entryData,
      itemsData,
      buffer,
    });

    return NextResponse.json({ data: newEntry });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof StockError ? error.message : "Achiziția nu a putut fi salvată. Verifică lotul și seria documentului." },
      { status: error instanceof StockError ? 400 : 500 },
    );
  }
}

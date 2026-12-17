import { can } from "@/features/permissions/policy";
import { requirePermission, forbidden } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import InternalComponentModel from "@/features/equipment/server/models/internalComponents.model";

export async function GET() {
  const sessionUser = await requirePermission("components", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const employees = await InternalComponentModel.find({});

    return NextResponse.json({ data: employees });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch equipment" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("components", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    const { id } = body;

    if (typeof id !== "string" || !id) {
      return NextResponse.json(
        { error: "ID-ul este obligatoriu pentru procesarea cererii" },
        { status: 400 },
      );
    }

    // Un upsert poate modifica un document existent doar cu permisiune de editare.
    const mayEdit = can(sessionUser, "components", "edit");
    if (!mayEdit) {
      if (await InternalComponentModel.exists({ id })) return forbidden();
      const created = await InternalComponentModel.create(body);
      return NextResponse.json({ data: created }, { status: 201 });
    }
    const result = await InternalComponentModel.findOneAndUpdate(
      { id },
      {
        $set: { ...body, items: undefined },
        $addToSet: { items: { $each: body.items || [] } },
      },
      { upsert: true, new: true },
    );

    return NextResponse.json({
      data: result,
      message: result.wasNew ? "Creat cu succes" : "Actualizat cu succes",
    });
  } catch (error: any) {
    console.error("Eroare la procesarea echipamentului:", error);

    if (error.code === 11000) {
      return NextResponse.json(
        { error: "Un echipament cu această serie există deja în baza de date" },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { error: "Eroare internă la salvarea datelor" },
      { status: 500 },
    );
  }
}

import { NextRequest, NextResponse } from "next/server";

import {
  requirePermission,
  forbidden,
} from "@/features/permissions/server/requirePermission";

import { can } from "@/features/permissions/policy";

import { previewMovementId } from "@/features/movements/server/services/movementNumbering.service";

import { isMovementType } from "@/features/movements/utils/isMovementType";

// Previzualizăm următorul număr disponibil pentru tipul de mișcare.
export async function GET(request: NextRequest) {
  // Verificăm autentificarea și drepturile de creare.
  const sessionUser = await requirePermission(
    ["handovers", "returns"],
    "create",
  );

  if (sessionUser instanceof Response) return sessionUser;

  try {
    // Preluăm tipul mișcării din parametrii URL.
    const type = request.nextUrl.searchParams.get("type");

    // Validăm tipul mișcării.
    if (!isMovementType(type)) {
      return NextResponse.json(
        { error: "Tipul de mișcare este invalid." },
        { status: 400 },
      );
    }

    // Verificăm permisiunile specifice operațiunii.
    if (type === "handover" && !can(sessionUser, "handovers", "create")) {
      return forbidden();
    }

    if (type === "return" && !can(sessionUser, "returns", "create")) {
      return forbidden();
    }

    // Transferurile sunt rezervate temporar administratorilor,
    // până la introducerea permisiunilor dedicate.
    if (
      type !== "handover" &&
      type !== "return" &&
      sessionUser.role !== "admin"
    ) {
      return forbidden();
    }

    // Obținem numărul estimativ fără incrementarea contorului.
    const id = await previewMovementId(type);

    return NextResponse.json(
      { id },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Numărul procesului-verbal nu a putut fi generat." },
      { status: 500 },
    );
  }
}

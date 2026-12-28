import { NextResponse } from "next/server";

import { inventory, type Access } from "@/features/permissions/policy";

import { requirePermission } from "@/features/permissions/server/requirePermission";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

// Prevenim memorarea răspunsurilor personalizate în cache-uri HTTP.
const RESPONSE_HEADERS = {
  "Cache-Control": "private, no-store",
};

// Configurația unei operațiuni de citire a inventarului.
interface EquipmentQueryOptions<T> {
  execute: (user: Access) => Promise<T>;
  errorMessage: string;
}

/**
 * Centralizează autentificarea, autorizarea, răspunsurile
 * și gestionarea erorilor pentru interogările inventarului.
 */
export async function handleEquipmentQuery<T>({
  execute,
  errorMessage,
}: EquipmentQueryOptions<T>): Promise<Response> {
  try {
    // Verificăm autentificarea și accesul la inventar.
    const sessionUser = await requirePermission(inventory, "view");

    if (sessionUser instanceof Response) {
      return sessionUser;
    }

    // Executăm operațiunea cu utilizatorul autentificat.
    const result = await execute(sessionUser);

    // Returnăm rezultatul operațiunii.
    return NextResponse.json(result, {
      status: 200,
      headers: RESPONSE_HEADERS,
    });
  } catch (error) {
    // Returnăm exclusiv erorile controlate de aplicație.
    if (error instanceof EquipmentQueryError) {
      return NextResponse.json(
        {
          error: error.message,
          field: error.field,
        },
        {
          status: error.statusCode,
          headers: RESPONSE_HEADERS,
        },
      );
    }

    // Protejăm informațiile interne ale serverului.
    return NextResponse.json(
      {
        error: errorMessage,
      },
      {
        status: 500,
        headers: RESPONSE_HEADERS,
      },
    );
  }
}

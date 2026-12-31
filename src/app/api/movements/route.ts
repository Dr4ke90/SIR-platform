import { requirePermission } from "@/features/permissions/server/requirePermission";

import { validateMovementPayload } from "@/features/movements/server/validators/validateMovementPayload";

import { createHandover } from "@/features/movements/server/services/createHandover.service";
import type { NextRequest } from "next/server";

import { validateMovementQuery } from "@/features/movements/server/validators/validateMovementQuery";

import { getMovementList } from "@/features/movements/server/services/movementList.service";
import { MovementError } from "@/features/movements/server/errors/MovementError";

// Returnăm lista paginată a proceselor-verbale,
// respectând filtrele și permisiunile utilizatorului.
export async function GET(request: NextRequest) {
  // Verificăm autentificarea și existența cel puțin
  // a unui drept de vizualizare a documentelor.
  const actor = await requirePermission(["handovers", "returns"], "view");

  if (actor instanceof Response) {
    return actor;
  }

  try {
    // Validăm paginarea, sortarea și filtrele de căutare.
    const query = validateMovementQuery(request.nextUrl.searchParams);

    // Obținem exclusiv documentele autorizate.
    const result = await getMovementList(query, actor);

    return Response.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // Returnăm erorile cunoscute de validare și autorizare.
    if (error instanceof MovementError && error.status < 500) {
      return Response.json(
        {
          error: error.message,
          field: error.field,
        },
        { status: error.status },
      );
    }

    // Protejăm detaliile interne ale aplicației.
    return Response.json(
      {
        error: "Procesele-verbale nu au putut fi încărcate.",
      },
      { status: 500 },
    );
  }
}

// Creăm un proces-verbal de mișcare a echipamentelor.
export async function POST(request: Request) {
  // Verificăm autentificarea și permisiunea de creare.
  // Momentan este disponibilă exclusiv predarea.
  const actor = await requirePermission("handovers", "create");

  if (actor instanceof Response) {
    return actor;
  }

  // Citim și verificăm structura JSON a cererii.
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      {
        error: "Corpul cererii conține date JSON invalide.",
      },
      { status: 400 },
    );
  }

  try {
    // Validăm și normalizăm datele procesului-verbal.
    const input = validateMovementPayload(body);

    // Direcționăm cererea către serviciul corespunzător
    // tipului de mișcare selectat.
    switch (input.type) {
      case "handover": {
        const result = await createHandover(input, actor);

        return Response.json(result, {
          status: 201,
          headers: {
            "Cache-Control": "no-store",
          },
        });
      }

      // Celelalte tipuri de mișcare vor fi activate
      // după implementarea serviciilor aferente.
      default:
        return Response.json(
          {
            error: "Acest tip de mișcare nu este disponibil momentan.",
            field: "type",
          },
          { status: 501 },
        );
    }
  } catch (error) {
    // Transmitem interfeței erorile de validare
    // și conflictele de business cunoscute.
    if (error instanceof MovementError && error.status < 500) {
      return Response.json(
        {
          error: error.message,
          field: error.field,
        },
        { status: error.status },
      );
    }

    // Protejăm informațiile interne ale aplicației
    // în cazul erorilor neașteptate.
    return Response.json(
      {
        error: "Procesul-verbal nu a putut fi salvat.",
      },
      { status: 500 },
    );
  }
}

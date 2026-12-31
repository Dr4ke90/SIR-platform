import { requirePermission } from "@/features/permissions/server/requirePermission";

import { readMovementStatistics } from "@/features/movements/server/services/movementStatistics.service";

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Returnăm statisticile proceselor-verbale
// accesibile utilizatorului autentificat.
export async function GET() {
  const actor = await requirePermission(["handovers", "returns"], "view");

  if (actor instanceof Response) {
    return actor;
  }

  try {
    const statistics = await readMovementStatistics(actor);

    return Response.json(statistics, {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    // Returnăm erorile de business cunoscute.
    if (error instanceof MovementError && error.status < 500) {
      return Response.json(
        {
          error: error.message,
        },
        { status: error.status },
      );
    }

    // Protejăm informațiile interne ale serverului.
    return Response.json(
      {
        error: "Statisticile mișcărilor nu au putut fi încărcate.",
      },
      { status: 500 },
    );
  }
}

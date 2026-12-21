import { requireSession } from "@/features/auth/server/session";
import { inventory } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import {
  saveLocation,
  listLocations,
} from "@/features/locations/server/services/locationService";

export async function GET() {
  const actor = await requirePermission(inventory, "view");
  if (actor instanceof Response) return actor;
  return Response.json({ data: await listLocations() });
}

export async function POST(request: Request) {
  // Doar administratorii pot crea locații.
  const actor = await requireSession("admin");

  if (actor instanceof Response) return actor;

  try {
    const input = await request.json();

    const location = await saveLocation(input.name);

    if (!location) {
      return Response.json(
        { error: "Denumire invalidă sau deja utilizată." },
        { status: 400 },
      );
    }

    // Returnăm locația creată pentru selectarea automată.
    return Response.json(
      {
        success: true,
        data: location,
      },
      { status: 201 },
    );
  } catch {
    return Response.json(
      { error: "Crearea locației a eșuat." },
      { status: 500 },
    );
  }
}

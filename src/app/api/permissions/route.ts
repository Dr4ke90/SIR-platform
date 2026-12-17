import { requireSession } from "@/features/auth/server/session";
import {
  getPermissionCatalog,
  updatePermissionPolicy,
  PolicyError,
} from "@/features/permissions/server/permissionPackages";

export async function GET() {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  return Response.json(await getPermissionCatalog(), {
    headers: { "Cache-Control": "no-store" },
  });
}

export async function PUT(request: Request) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  try {
    await updatePermissionPolicy(await request.json().catch(() => null), actor.id);
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof PolicyError)
      return Response.json(
        { error: error.message || "Configurație invalidă." },
        { status: 400 },
      );
    if (error instanceof Error && "code" in error && error.code === 11000) {
      return Response.json(
        { error: "Denumirea există deja." },
        { status: 409 },
      );
    }
    return Response.json(
      { error: "Modificarea nu a fost salvată." },
      { status: 500 },
    );
  }
}

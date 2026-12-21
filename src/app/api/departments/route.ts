import { requireSession } from "@/features/auth/server/session";
import { inventory } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import {
  saveDepartment,
  listDepartments,
} from "@/features/departments/server/services/departmentService";

export async function GET() {
  const actor = await requirePermission(inventory, "view");
  if (actor instanceof Response) return actor;
  return Response.json({ data: await listDepartments() });
}

export async function POST(request: Request) {
  // Doar administratorii pot crea departamente.
  const actor = await requireSession("admin");

  if (actor instanceof Response) return actor;

  try {
    const input = await request.json();

    const department = await saveDepartment(input.name);

    if (!department) {
      return Response.json(
        { error: "Denumire invalidă sau deja utilizată." },
        { status: 400 },
      );
    }

    // Returnăm departamentul creat pentru selectarea automată.
    return Response.json(
      {
        success: true,
        data: department,
      },
      { status: 201 },
    );
  } catch {
    return Response.json(
      { error: "Crearea departamentului a eșuat." },
      { status: 500 },
    );
  }
}

import { requireSession } from "@/features/auth/server/session";
import { saveDepartment } from "@/features/departments/server/services/departmentService";

export async function PUT(request: Request, context: {params: Promise<{id:string}>}) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  try {
    const input = await request.json();
    if (!await saveDepartment(input.name, (await context.params).id)) return Response.json({error:"Denumire invalidă sau deja utilizată."},{status:400});
    return Response.json({success:true});
  } catch {
    return Response.json({error: "Salvarea a eșuat."},{status:400});
  }
}

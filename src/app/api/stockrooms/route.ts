import { requireSession } from "@/features/auth/server/session";
import { inventory } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import { saveStockroom, StockError, visibleStockrooms } from "@/features/stockrooms/server/services/stockroomService";

export async function GET() {
  const actor = await requirePermission(inventory, "view");
  if (actor instanceof Response) return actor;
  return Response.json({ data: await visibleStockrooms(actor) });
}

export async function POST(request: Request) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  try {
    const input = await request.json();
    await saveStockroom(actor, input);
    return Response.json({success:true});
  } catch (error) {
    return Response.json({error: error instanceof StockError ? error.message : "Salvarea a eșuat."},{status:400});
  }
}

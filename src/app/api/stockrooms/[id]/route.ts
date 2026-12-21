import { requireSession } from "@/features/auth/server/session";
import { saveStockroom, StockError } from "@/features/stockrooms/server/services/stockroomService";

export async function PUT(request: Request, context: {params: Promise<{id:string}>}) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  try {
    const input = await request.json();
    await saveStockroom(actor, input, (await context.params).id);
    return Response.json({success:true});
  } catch (error) {
    return Response.json({error: error instanceof StockError ? error.message : "Salvarea a eșuat."},{status:400});
  }
}

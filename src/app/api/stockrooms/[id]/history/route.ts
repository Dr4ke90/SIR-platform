import { requireSession } from "@/features/auth/server/session";
import { getStockroom } from "@/features/stockrooms/server/services/stockroomService";

export async function GET(_: Request, context: {params:Promise<{id:string}>}) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const room = await getStockroom((await context.params).id);
  if (!room) return new Response(null,{status:404});
  return Response.json({data:room.history ?? []});
}

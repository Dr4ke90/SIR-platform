import mongoose from "mongoose";
import { inventory } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import { changeStatus } from "@/features/equipment/server/services/equipmentStatusService";
import { StockError } from "@/features/stockrooms/server/services/stockroomService";

export async function POST(request: Request, context: {params: Promise<{id:string}>}) {
  const actor = await requirePermission(inventory,"edit");
  if (actor instanceof Response) return actor;
  const {id} = await context.params;
  const session = await mongoose.startSession();
  try {
    const body = await request.json();
    await session.withTransaction(() => changeStatus(actor,id,body,session));
    return Response.json({success:true});
  } catch (error) {
    return Response.json({error: error instanceof StockError ? error.message : "Schimbarea a eșuat."},{status:400});
  } finally { await session.endSession(); }
}

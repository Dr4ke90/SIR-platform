import { requireSession } from "@/features/auth/server/session";
import { getStockroom } from "@/features/stockrooms/server/services/stockroomService";
import Employee from "@/features/employees/server/models/employee.model";

export async function GET(request: Request, context: {params:Promise<{id:string}>}) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const room = await getStockroom((await context.params).id);
  const index = Number(new URL(request.url).searchParams.get("index"));
  const event = room?.history?.[index];
  if (!room || !event?.previous || event.previous===event.manager) return new Response(null,{status:404});
  const employees = await Employee.find({id:{$in:[event.previous,event.manager]}},"id name").lean<{id:string;name:string}[]>();
  const name = (id:string) => (employees.find(e=>e.id===id)?.name ?? "—")+" ("+id+")";
  const text = ["PROCES-VERBAL DE PREDARE-PRIMIRE A GESTIUNII",room.name,
    new Date(event.at).toLocaleString("ro-RO",{timeZone:"Europe/Bucharest"}),
    "Predă: "+name(event.previous),"Primește: "+name(event.manager),
    "Motiv: "+event.reason,"Semnătura predătorului __________________","Semnătura primitorului __________________"].join("\n\n");
  return new Response("\uFEFF"+text,{headers:{"Content-Type":"text/plain; charset=utf-8",
    "Content-Disposition":"attachment; filename=predare-gestiune.txt","Cache-Control":"no-store"}});
}

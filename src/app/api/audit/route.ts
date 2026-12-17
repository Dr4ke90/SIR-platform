import { requireSession } from "@/features/auth/server/session";
import { history } from "@/features/audit/server/audit";

export async function GET(request: Request) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const result = await history(new URL(request.url).searchParams);
  if (!result) return new Response(null, { status: 400 });
  return Response.json(result, { headers: { "Cache-Control": "no-store" } });
}

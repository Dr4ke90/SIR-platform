import { audit } from "@/features/audit/server/audit";
import { getSessionAccounts } from "@/features/users/server/repositories/usersRepo";
import { currentSession } from "@/features/auth/server/session";
import { listSessions } from "@/features/auth/server/services/session.service";
import { removeSessions } from "@/features/auth/server/repositories/session.repository";

export async function GET() {
  const session = await currentSession();
  if (!session) return new Response(null, { status: 401 });
  if (session.user.role !== "admin") return new Response(null, { status: 403 });
  const data = await listSessions(session.item.sid);
  return Response.json(data, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const session = await currentSession();
  if (!session) return new Response(null, { status: 401 });
  if (session.user.role !== "admin") return new Response(null, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body.userId !== "string" || !body.userId) {
    return new Response(null, { status: 400 });
  }

  // Administratorul păstrează sesiunea curentă și o închide doar prin logout.
  const own = body.userId === session.user.id;
  if (!own && !(await getSessionAccounts([body.userId])).length) {
    return new Response(null, { status: 409 });
  }
  let changed;
  if (body.action === "others" && own) {
    changed = await removeSessions(body.userId, { except: session.item.sid });
  } else if (body.action === "all" && !own) {
    changed = await removeSessions(body.userId, "all");
  } else if (body.action === "one" && typeof body.sid === "string" && body.sid !== session.item.sid) {
    changed = await removeSessions(body.userId, { sid: body.sid });
  } else {
    return new Response(null, { status: 400 });
  }
  if (changed && ("deletedCount" in changed ? changed.deletedCount : changed.modifiedCount)) {
    const scope = body.action === "one" ? "O sesiune" : own ? "Celelalte sesiuni" : "Toate sesiunile";
    await audit("revoke", session.user.id, { user: body.userId, changes: [scope] });
  }
  return new Response(null, { status: 204 });
}

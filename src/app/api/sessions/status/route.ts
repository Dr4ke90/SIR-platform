import { currentSession } from "@/features/auth/server/session";
import { SESSION } from "@/features/auth/constants/session.constants";
import { touchSession } from "@/features/auth/server/repositories/session.repository";

// Citirea periodică verifică revocarea fără a prelungi o sesiune inactivă.
async function status(active: boolean) {
  const session = await currentSession();
  if (!session) return new Response(null, { status: 401 });
  const { item, user } = session;
  const now = Date.now();
  if (active && !await touchSession(user.id, item.sid, now)) {
    return new Response(null, { status: 401 });
  }
  return Response.json({
    now, userId: user.id, rights: user.rights, expiresAt: item.expiresAt,
    idleUntil: (active ? now : item.lastActivityAt) + SESSION.idle,
  }, { headers: { "Cache-Control": "no-store" } });
}

export const GET = () => status(false);
export const POST = () => status(true);

import { needsDirectory } from "@/features/permissions/policy";
import { requireSession } from "@/features/auth/server/session";
import { accountResponse } from "@/features/users/server/accountResponse";
import { addUser, readAllUsers } from "@/features/users/server/services/usersService";

export async function GET() {
  const actor = await requireSession();
  if (actor instanceof Response) return actor;
  if (!needsDirectory(actor)) return new Response(null, { status: 403 });
  return accountResponse(() => readAllUsers(actor.role === "admin"));
}

export async function POST(request: Request) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const body: unknown = await request.json().catch(() => null);
  return accountResponse(() => addUser(body, actor.id), 201);
}

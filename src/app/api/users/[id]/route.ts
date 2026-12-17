import { requireSession } from "@/features/auth/server/session";
import { accountResponse } from "@/features/users/server/accountResponse";
import { readUserById, updateUser } from "@/features/users/server/services/usersService";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const { id } = await params;
  return accountResponse(() => readUserById(id));
}

export async function PUT(request: Request, { params }: Context) {
  const actor = await requireSession("admin");
  if (actor instanceof Response) return actor;
  const { id } = await params;
  const body: unknown = await request.json().catch(() => null);
  return accountResponse(() => updateUser(id, body, actor.id));
}

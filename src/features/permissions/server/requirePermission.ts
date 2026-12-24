import { requireSession } from "@/features/auth/server/session";
import { can, type Action, type Resource } from "../policy";

export const forbidden = () =>
  Response.json({ error: "Acces interzis." }, { status: 403 });

export async function requirePermission(
  resource: Resource | Resource[],
  action: Action,
) {
  const user = await requireSession();
  if (user instanceof Response) return user;
  const choices = Array.isArray(resource) ? resource : [resource];
  return choices.some((item) => can(user, item, action)) ? user : forbidden();
}

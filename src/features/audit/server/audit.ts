import "server-only";
import { events, modules, type Action, type AuditRow } from "../events";
import { append, readEvents } from "./repositories/audit.repository";

type Details = Partial<Pick<AuditRow, "user" | "packageId" | "changes">>;

// Primim doar identificatori și descrieri construite pe server, fără documente sau cereri brute.
export async function audit(
  action: Action,
  actor?: string,
  { user, packageId, changes = [] }: Details = {},
) {
  try {
    await append({
      at: new Date(),
      action,
      actor,
      user,
      roleId: packageId,
      changes,
    });
  } catch {
    // O eroare de jurnalizare nu trebuie să determine repetarea operației deja salvate.
    console.error("Înregistrarea evenimentului de audit a eșuat.", action);
  }
}

export async function history(params: URLSearchParams) {
  const user = params.get("user") || undefined;
  const moduleKey = params.get("module");
  const action = params.get("action");
  const page = Number(params.get("page") ?? 1);
  const from = params.has("from") ? new Date(params.get("from")!) : undefined;
  const until = params.has("until")
    ? new Date(params.get("until")!)
    : undefined;
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    page > 100000 ||
    (user && user.length > 100) ||
    (moduleKey && !Object.hasOwn(modules, moduleKey)) ||
    (from && !Number.isFinite(from.getTime())) ||
    (until && !Number.isFinite(until.getTime())) ||
    (from && until && from >= until)
  )
    return null;

  // Acceptăm doar acțiunile din catalog și citim un rând suplimentar pentru paginare.
  const allowed = (Object.keys(events) as Action[]).filter(
    (key) =>
      (!moduleKey || events[key][0] === moduleKey) &&
      (!action || key === action),
  );
  if (!allowed.length) return null;
  const size = 25;
  const rows = await readEvents(
    { user, from, until, actions: action || moduleKey ? allowed : undefined },
    (page - 1) * size,
    size + 1,
  );
  // Transformăm câmpurile MongoDB în structura utilizată de API.
  return {
    more: rows.length > size,
    rows: rows
      .slice(0, size)
      .map(({ _id, at, actor, user, roleId, action, changes }) => ({
        id: String(_id),
        at: at.toISOString(),
        actor,
        user,
        packageId: roleId,
        action,
        changes,
      })),
  };
}

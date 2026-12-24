import { can, device, type Access } from "../policy";

// Categoria unui bun existent se stabilește pe server. Editarea obișnuită nu poate
// transfera un bun între module sau schimba identificatorul său.
type Item = { type?: string; category?: string; id?: string };
export function editable(user: Access, stored: Item, payload: Item) {
  if (
    !payload ||
    typeof payload !== "object" ||
    Array.isArray(payload) ||
    Object.keys(payload).some((key) => key.startsWith("$") || key.includes("."))
  )
    return false;
  if (payload.id !== undefined && payload.id !== stored.id) return false;
  const resource = device(stored);
  return (
    can(user, resource, "edit") &&
    resource ===
      device({
        id: stored.id,
        type: payload.type ?? stored.type,
        category: payload.category ?? stored.category,
      })
  );
}

export function canRegister(user: Access, item: Item) {
  if (
    !item ||
    typeof item.id !== "string" ||
    !/^(CIT|CTB|CTM)/.test(item.id) ||
    typeof item.type !== "string"
  )
    return false;
  const resource = device({ type: item.type });
  return (
    resource === device({ id: item.id }) &&
    resource === device({ category: item.category }) &&
    can(user, resource, "create")
  );
}

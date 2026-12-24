"use client";
import type { MRT_RowData, MRT_TableOptions } from "material-react-table";
import type { Resource } from "../policy";
import { usePermissions } from "./usePermissions";

// Păstrăm acțiunile definite de fiecare tabel și le restrângem după rol.
export function useTableAccess<T extends MRT_RowData>(
  resource: Resource,
  options: Partial<MRT_TableOptions<T>>,
) {
  const allowed = usePermissions();
  const edit = allowed(resource, "edit") && options.enableEditing !== false;
  const create = allowed(resource, "create");
  return {
    ...options,
    enableEditing: edit || (create && !!options.onCreatingRowSave),
    enableRowActions: edit || (create && !!options.onCreatingRowSave),
    ...(edit || !create || !options.onCreatingRowSave
      ? {}
      : {
          renderRowActions: () => null,
        }),
    renderTopToolbarCustomActions: create
      ? options.renderTopToolbarCustomActions
      : undefined,
  };
}

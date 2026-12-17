"use client";
import type { PermissionCatalog } from "@/features/permissions/policy";
import { Chip } from "@mui/material";
import { MRT_ColumnDef } from "material-react-table";
import { User } from "@/features/users/types/user.type";

export const useUsersMainColumnsConfig = (
  catalog: PermissionCatalog | undefined,
  counts: Map<string, number> | undefined,
  showSessions: (account: User) => void,
): MRT_ColumnDef<User>[] => {
  return [
    {
      accessorKey: "id",
      header: "ID",
      size: 30,
      enableEditing: false,
    },
    {
      accessorKey: "name",
      header: "Nume",
      size: 200,
    },
    {
      accessorKey: "username",
      header: "Username",
      size: 250,
    },
    {
      id: "role",
      header: "Rol",
      size: 160,
      accessorFn: (row) =>
        row.role === "admin" ? "Administrator" : "Utilizator",
    },

    {
      id: "permissions",
      header: "Pachet de permisiuni",
      size: 160,
      accessorFn: (row) => {
        // Administratorii au acces complet.
        if (row.role === "admin") return "Acces complet";

        const access = catalog?.accounts[row.id];
        const permissionPackage = catalog?.packages.find(
          (r) => r.id === access?.packageId,
        );

        return permissionPackage?.name ?? "—";
      },
    },
    {
      id: "status",
      header: "Status",
      size: 150,
      accessorFn: (row) =>
        !row.active
          ? "Inactiv"
          : row.blockedUntil > Date.now()
            ? "Blocat temporar"
            : "Activ",
      Cell: ({ cell }) => {
        const status = cell.getValue<string>();
        return (
          <Chip
            size="small"
            label={status}
            color={
              status === "Activ"
                ? "success"
                : status === "Inactiv"
                  ? "error"
                  : "warning"
            }
          />
        );
      },
    },
    {
      id: "sessions",
      header: "Sesiuni",
      columnDefType: "display",
      enableEditing: false,
      size: 130,
      Cell: ({ row }) => {
        if (!row.original.active)
          return <Chip size="small" variant="outlined" label="0 active" />;
        if (!counts || !row.original.id) return "—";
        const count = counts.get(row.original.id) ?? 0;
        return (
          <Chip
            size="small"
            variant="outlined"
            color={count ? "success" : "default"}
            label={count === 1 ? "1 activă" : count + " active"}
            aria-label={`Vezi sesiunile pentru ${row.original.name} (${count})`}
            onClick={(event) => {
              event.stopPropagation();
              showSessions(row.original);
            }}
          />
        );
      },
    },
    {
      accessorKey: "lastLoginAt",
      header: "Ultima autentificare",
      size: 180,
      Cell: ({ row }) =>
        row.original.lastLoginAt
          ? new Date(row.original.lastLoginAt).toLocaleString("ro-RO", {
              dateStyle: "short",
              timeStyle: "short",
            })
          : "—",
    },
  ];
};

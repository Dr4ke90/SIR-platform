import type { MRT_TableOptions } from "material-react-table";
import { MenuItem } from "@mui/material";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import type { User, UserAction } from "../../../types/user.type";
import { titles, type Operation } from "../../components/AccountDialog";

export function useUsersMainTableConfig(open: (operation: Operation) => void, permissions: (user: User) => void, history: (user: User) => void): Partial<MRT_TableOptions<User>> {
  const { user } = useUser();
  return {
    enableEditing: false,
    enableRowActions: true,
    enableExpanding: false,
    enableRowSelection: false,
    muiTableContainerProps: { sx: { overflow: "auto", height: "calc(100vh - 210px)" } },
    renderTopToolbarCustomActions: () => (
      <TopToolbarActions label="Adaugă utilizator" onAdd={() => open({ action: "create" })} />
    ),
    renderRowActionMenuItems: ({ row, closeMenu }) => {
      const account = row.original;
      const actions: UserAction[] = account.active ? ["edit", "reset"] : ["activate"];
      if (account.active && account.blockedUntil > Date.now()) actions.push("unlock");
      if (account.active && account.id !== user?.id) actions.push("deactivate");
      const items = actions.map((action) => (
        <MenuItem key={action} onClick={() => {
          closeMenu();
          open({ action, account });
        }} sx={{ color: action === "deactivate" ? "error.main" : undefined }}>
          {titles[action]}
        </MenuItem>
      ));
      if (account.active && account.role === "user") items.splice(1, 0,
        <MenuItem key="permissions" onClick={() => {
          closeMenu();
          permissions(account);
        }}>Gestionează permisiuni</MenuItem>,
      );
      if (account.active) items.push(
        <MenuItem key="history" onClick={() => {
          closeMenu();
          history(account);
        }}>Istoric utilizator</MenuItem>,
      );
      return items;
    },
  };
}

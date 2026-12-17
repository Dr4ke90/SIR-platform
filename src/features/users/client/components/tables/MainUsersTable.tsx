"use client";
import { AuditHistory } from "@/features/audit/client/AuditHistory";
import Modal from "@/shared/components/ui/Modal";
import LinkedTable from "@/shared/components/ui/table/LinkedTable";
import { PermissionsModal } from "@/features/permissions/client/PermissionsModal";
import { usePermissionCatalog } from "@/features/permissions/client/usePermissionCatalog";
import type { User } from "../../../types/user.type";
import { useState } from "react";
import axios from "axios";
import { useQuery } from "@tanstack/react-query";
import { SessionPanel } from "@/features/auth/client/components/SessionPanel";
import { SESSION } from "@/features/auth/constants/session.constants";
import type { SessionRow } from "@/features/auth/types/session.type";
import { AccountDialog, type Operation } from "../AccountDialog";
import { Alert, Box, Button, Snackbar } from "@mui/material";
import Loader from "@/shared/components/ui/Loader";
import { useUsersMainColumnsConfig } from "@/features/users/client/configs/columns/main/usersColumsConfig";
import { useUsers } from "@/features/users/client/hooks/useUsers";
import { useUsersMainTableConfig } from "@/features/users/client/configs/tables/usersMainTableConfig";

export const MainUsersTable = () => {
  const { data, isLoading, isError } = useUsers(30_000);
  const [operation, open] = useState<Operation | null>(null);
  const [notice, notify] = useState("");
  const [target, setTarget] = useState<User | null>(null);
  const permissions = usePermissionCatalog();
  const [history, setHistory] = useState<User | null>(null);
  const mainTableConfig = useUsersMainTableConfig(open, setTarget, setHistory);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Verificăm starea actuală și când alt administrator dezactivează contul între timp.
  const selected = data?.find((account) => account.id === selectedId && account.active);
  const canManage = data?.some((account) => account.id === target?.id && account.active);
  const canSubmit = operation?.action === "create" || data?.some((account) =>
    account.id === operation?.account?.id && account.active === (operation?.action !== "activate")
  );

  // Încărcăm toate sesiunile într-o singură cerere pentru întregul tabel.
  const sessions = useQuery({
    queryKey: ["sessions", "admin"],
    queryFn: async () => (await axios.get<SessionRow[]>("/api/sessions")).data,
    refetchInterval: SESSION.poll,
    retry: false,
  });
  const counts = new Map<string, number>();
  for (const row of sessions.data ?? []) {
    counts.set(row.userId, (counts.get(row.userId) ?? 0) + 1);
  }
  const mainTableColumns = useUsersMainColumnsConfig(
    permissions.data,
    sessions.isSuccess ? counts : undefined,
    (account) => setSelectedId(account.id),
  );

  const filteredData = data
    ?.filter((e) => e.id !== "U0000")
    .slice()
    .reverse();

  if (isLoading) {
    return <Loader />;
  }

  if (isError)
    return (
      <Box
        className="flex items-center justify-center font-bold"
        sx={{ height: "calc(100vh - 80px)" }}
      >
        Ceva nu a mers bine
      </Box>
    );

  return (
    <>
      {history && <Modal.Window open maxWidth="xl" title={"Istoric · " + history.name}
        onClose={() => setHistory(null)} actions={<Button onClick={() => setHistory(null)}>Închide</Button>}>
        <AuditHistory userId={history.id} />
      </Modal.Window>}
      {permissions.isError && <Alert severity="error"
        action={<Button onClick={() => permissions.refetch()}>Reîncearcă</Button>}>
        Pachetele de permisiuni nu au putut fi încărcate.
      </Alert>}
      {target && canManage && permissions.isSuccess && <PermissionsModal catalog={permissions.data}
        account={target} close={(message) => {
          setTarget(null);
          if (message) {
            notify(message);
            void permissions.refetch();
          }
        }} />}
      {operation && canSubmit && <AccountDialog operation={operation} close={(message) => {
        open(null);
        if (message) { notify(message); void permissions.refetch(); }
      }} />}
      <Snackbar open={!!notice} message={notice} autoHideDuration={4500} onClose={() => notify("")} />
      {sessions.isError && (
        <Alert severity="error" action={<Button onClick={() => sessions.refetch()}>Reîncearcă</Button>}>
          Sesiunile nu au putut fi încărcate.
        </Alert>
      )}
      <LinkedTable
        columns={mainTableColumns}
        data={filteredData!}
        tableCustomOptions={mainTableConfig}
      />
      {selected && sessions.isSuccess && (
        <SessionPanel
          name={selected.name}
          rows={sessions.data.filter((row) => row.userId === selected.id)}
          loading={sessions.isFetching}
          onClose={() => setSelectedId(null)}
          refresh={sessions.refetch}
        />
      )}
    </>
  );
};

"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import axios from "axios";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import type { MRT_ColumnDef } from "material-react-table";
import Modal from "@/shared/components/ui/Modal";
import Table from "@/shared/components/ui/table/Table";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";
import {
  actions,
  defaultPermissionPackages,
  getEffectivePermissions,
  modules,
  operations,
  permissions,
  resources,
  type PermissionCatalog,
  type Permission,
  type Resource,
} from "../policy";

type Target = { id: string; name: string };
type Row = { id: Resource };
const rows = resources.map((id) => ({ id }));
const empty = { packageId: "none", allow: [], deny: [] };
const isBase = (id: string) =>
  defaultPermissionPackages.some((role) => role.id === id);
const toggle = (list: Permission[], value: Permission, enabled: boolean) =>
  enabled
    ? [...new Set([...list, value])]
    : list.filter((item) => item !== value);

interface Props {
  catalog: PermissionCatalog;
  account?: Target;
  close: (message?: string) => void;
}

export function PermissionsEditor({ catalog, account, close }: Props) {
  const initial = account ? (catalog.accounts[account.id] ?? empty) : empty;
  const [packageId, setPackageId] = useState(account ? initial.packageId : "");
  const [allow, setAllow] = useState<Permission[]>(initial.allow);
  const [deny, setDeny] = useState<Permission[]>(initial.deny);
  const [rights, setRights] = useState<Permission[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { control, getValues, reset } = useForm({
    defaultValues: { name: "" },
  });
  const selected = catalog.packages.find((r) => r.id === packageId);
  const fixed = !account && isBase(packageId);
  const assigned = Object.values(catalog.accounts).filter(
    (a) => a.packageId === packageId,
  ).length;
  const applied = getEffectivePermissions(
    account ? selected : { id: packageId, name: "", rights },
    { packageId, allow, deny },
  );
  const inactive = (
    account ? [...(selected?.rights ?? []), ...allow] : rights
  ).filter((p) => !deny.includes(p) && !applied.includes(p));

  function changePackage(id: string) {
    const permissionPackage = catalog.packages.find((r) => r.id === id);
    setPackageId(id);
    setError("");
    setDeleting(false);
    if (!account) {
      reset({ name: permissionPackage?.name ?? "" });
      setRights(permissionPackage?.rights ?? []);
    }
  }

  // Același tabel editează un rol sau excepțiile unui singur cont.
  const columns: MRT_ColumnDef<Row>[] = [
    {
      accessorKey: "id",
      header: "Modul",
      size: 155,
      Cell: ({ row }) => modules[row.original.id],
    },
    ...operations.map(
      (action): MRT_ColumnDef<Row> => ({
        id: action,
        header: actions[action],
        size: account ? 149 : 105,
        Cell: ({ row }) => {
          const key: Permission = `${row.original.id}.${action}`;
          if (!permissions.includes(key)) return "—";
          const label = `${modules[row.original.id]} · ${actions[action]}`;
          if (!account)
            return (
              <Checkbox
                size="small"
                disabled={fixed || busy}
                checked={rights.includes(key)}
                slotProps={{ input: { "aria-label": label } }}
                onChange={(_, checked) =>
                  setRights(toggle(rights, key, checked))
                }
              />
            );
          return (
            <Box
              component="select"
              aria-label={label}
              disabled={busy}
              sx={{
                width: "100%",
                p: 0.6,
                borderRadius: 1,
                cursor: "pointer",
                color: applied.includes(key)
                  ? "success.dark"
                  : "text.secondary",
                bgcolor: applied.includes(key) ? "#e8f5e9" : "action.hover",
              }}
              value={
                deny.includes(key)
                  ? "deny"
                  : allow.includes(key)
                    ? "allow"
                    : "inherit"
              }
              onChange={(event) => {
                setAllow(toggle(allow, key, event.target.value === "allow"));
                setDeny(toggle(deny, key, event.target.value === "deny"));
              }}
            >
              <option value="inherit">
                Moștenit · {selected?.rights.includes(key) ? "Da" : "Nu"}
              </option>
              <option value="allow">Permis</option>
              <option value="deny">Interzis</option>
            </Box>
          );
        },
      }),
    ),
  ];

  async function save() {
    setBusy(true);
    setError("");
    try {
      const payload = account
        ? { action: "assign", userId: account.id, packageId, allow, deny }
        : deleting
          ? { action: "delete", id: packageId }
          : { action: "save", id: packageId, name: getValues("name"), rights };
      await axios.put("/api/permissions", payload);
      close(
        deleting ? "Pachetul a fost șters." : "Drepturile au fost salvate.",
      );
    } catch (reason) {
      const message =
        axios.isAxiosError(reason) && reason.response?.data?.error;
      setError(
        typeof message === "string" ? message : "Salvarea a eșuat. Reîncearcă.",
      );
    } finally {
      setBusy(false);
    }
  }

  // Acțiunile și matricea sunt comune paginii de roluri și ferestrei individuale.
  const buttons = (
    <>
      {!account && packageId && !fixed && !deleting && (
        <Button
          sx={{ mr: "auto" }}
          color="error"
          disabled={busy || assigned > 0}
          onClick={() => setDeleting(true)}
        >
          Șterge pachetul
        </Button>
      )}
      <Button
        disabled={busy}
        onClick={() =>
          deleting ? setDeleting(false) : account ? close() : changePackage("")
        }
      >
        Anulează
      </Button>
      <Button
        variant="contained"
        color={deleting ? "error" : "primary"}
        onClick={save}
        disabled={busy || fixed || (!!account && !selected)}
      >
        {deleting ? "Confirmă ștergerea" : "Salvează"}
      </Button>
    </>
  );
  const content = (
    <Stack spacing={1.5}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        spacing={2}
        alignItems="center"
      >
        <TextField
          select
          size="small"
          label="Pachet de permisiuni"
          fullWidth
          disabled={busy || deleting}
          value={packageId || "new"}
          onChange={(e) =>
            changePackage(e.target.value === "new" ? "" : e.target.value)
          }
        >
          {!account && <MenuItem value="new">+ Pachet nou</MenuItem>}
          {catalog.packages.map((r) => (
            <MenuItem key={r.id} value={r.id}>
              {r.name}
            </MenuItem>
          ))}
        </TextField>
        {!account && !fixed && (
          <Box sx={{ width: "100%" }}>
            <ControlledTextField
              control={control}
              name="name"
              label="Denumire pachet"
              required
              disabled={busy || deleting}
            />
          </Box>
        )}
        {account && (
          <Button
            sx={{ minWidth: 180 }}
            disabled={busy}
            onClick={() => {
              setAllow([]);
              setDeny([]);
            }}
          >
            Șterge excepțiile
          </Button>
        )}
      </Stack>
      {deleting ? (
        <Alert severity="warning">
          Ștergi definitiv pachetul „{selected?.name}”?
        </Alert>
      ) : (
        <>
          <Typography variant="body2">
            {account
              ? "Excepțiile se păstrează la schimbarea pachetului. Verde indică accesul efectiv."
              : fixed
                ? "Pachet implicit. Poți crea un pachet nou pentru alte drepturi."
                : packageId
                  ? `Modificarea afectează toate conturile asociate (${assigned}).`
                  : "Bifează drepturile acordate prin acest pachet."}
          </Typography>
          <Table
            data={rows}
            columns={columns}
            tableCustomOptions={{
              enableEditing: false,
              enableRowActions: false,
              enableExpanding: false,
              enableClickToCopy: false,
              enableRowPinning: false,
              enableRowSelection: false,
              enableTopToolbar: false,
              enableBottomToolbar: false,
              enablePagination: false,
              enableSorting: false,
              enableColumnFilters: false,
              muiTableContainerProps: {
                sx: { maxHeight: "46vh", overflow: "auto" },
              },
            }}
          />
          <Typography variant="caption">
            Orice acțiune cere vizualizare. Cererile de materiale cer acces la
            proiecte. Achizițiile cer dreptul de a crea bunuri. Predarea și
            returul cer vizualizarea angajaților și proiectelor, plus editarea
            bunurilor transferate.
          </Typography>
          {!!inactive.length && (
            <Alert severity="warning">
              Drepturi inactive din lipsa permisiunilor necesare:{" "}
              {[...new Set(inactive)]
                .map((key) => {
                  const [resource, action] = key.split(".");
                  return (
                    modules[resource as Resource] +
                    " – " +
                    actions[action as keyof typeof actions]
                  );
                })
                .join(", ")}
              .
            </Alert>
          )}
        </>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );

  if (account)
    return (
      <Modal.Window
        open
        maxWidth="lg"
        onClose={busy ? undefined : () => close()}
        title={"Permisiuni · " + account.name}
        actions={buttons}
      >
        {content}
      </Modal.Window>
    );

  return (
    <Stack spacing={2} sx={{ p: 1 }}>
      <Typography variant="h5" component="h1">
        Pachete de permisiuni
      </Typography>
      {content}
      <Stack direction="row" spacing={1} justifyContent="flex-end">
        {buttons}
      </Stack>
    </Stack>
  );
}

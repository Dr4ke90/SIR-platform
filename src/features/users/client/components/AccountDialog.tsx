"use client";

import { useId, useState, type FormEvent } from "react";
import axios from "axios";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  Stack,
} from "@mui/material";
import { useForm } from "react-hook-form";
import Modal from "@/shared/components/ui/Modal";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";
import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import NewPasswordFields from "@/shared/components/ui/NewPasswordFields";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import type { User, UserAction } from "../../types/user.type";
import { userFactory } from "../../factories/userFactory";
import { validatePasswordPolicy } from "../../../auth/utils/passwordPolicy";
import { useCreateUser } from "../hooks/useCreateUser";
import { useUpdateUser } from "../hooks/useUpdateUser";
import { getFormString } from "@/shared/utils/getFormStrings";
import { PASSWORD_POLICY_MESSAGE } from "@/features/auth/constants/password.constants";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useUsers } from "@/features/users/client/hooks/useUsers";

type AccountDialogProps = Readonly<{
  operation: Operation;
  close: (message?: string) => void;
}>;
export type Operation =
  | { action: "create"; account?: never }
  | { action: UserAction; account: User };
export const titles = {
  create: "Adaugă utilizator",
  edit: "Editează utilizator",
  reset: "Resetează parola",
  activate: "Activează contul",
  deactivate: "Dezactivează contul",
  unlock: "Deblochează contul",
};

export function AccountDialog({ operation, close }: AccountDialogProps) {
  const { action, account } = operation;
  const { user } = useUser();
  const own = !!account && account.id === user?.id;
  const formId = useId();
  const { control, getValues } = useForm({
    defaultValues: {
      name: account?.name ?? "",
      username: account?.username ?? "",
      employeeId: account?.employeeId ?? "",
      role: account?.role ?? "user",
    },
  });
  const roles = [
    { id: "admin", name: "Administrator" },
    { id: "user", name: "Utilizator" },
  ];
  const create = useCreateUser();
  const update = useUpdateUser();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const profile = action === "create" || action === "edit";
  const passwordForm = action === "create" || action === "reset";
  const {
    data: employees,
    isLoading: loadingEmployees,
    isError: employeesError,
  } = useEmployees();

  const {
    data: users,
    isLoading: loadingUsers,
    isError: usersError,
  } = useUsers();

  // Identificăm angajații deja asociați altor conturi.
  const assignedEmployeeIds = new Set(
    users
      ?.filter((item) => item.id !== account?.id)
      .map((item) => item.employeeId)
      .filter(Boolean) ?? [],
  );

  // Păstrăm asocierea curentă și permitem selectarea
  // angajaților activi care nu au deja un cont.
  const availableEmployees =
    employees?.filter((employee) => {
      if (employee.id === "E0000") return false;

      if (employee.id === account?.employeeId) return true;

      return (
        employee.status?.trim().toLowerCase() === "activ" &&
        !assignedEmployeeIds.has(employee.id)
      );
    }) ?? [];

  const loadingAssociations = loadingEmployees || loadingUsers;
  const associationError = employeesError || usersError;

  // Citim câmpurile secrete numai la trimitere. Confirmarea rămâne locală.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    // Autocompletarea afișează eticheta, dar serverul primește identificatorul rolului.
    // Transmitem identificatorii selectați în autocomplete.
    if (profile) {
      values.set("role", getValues("role"));
      values.set("employeeId", getValues("employeeId"));
    }
    setError("");
    setBusy(true);
    try {
      if (action === "create" || action === "reset") {
        const password = getFormString(values, "password");
        const confirmation = getFormString(values, "confirmation");
        const problem = validatePasswordPolicy(password);
        if (problem) return setError(problem);
        if (password !== confirmation) return setError("Parolele nu coincid.");
        const credentials = {
          password,
          mustChangePassword: values.has("temporary"),
        };
        if (action === "create")
          await create({ ...userFactory(values), ...credentials });
        else {
          await update(account.id, { action, ...credentials });
          if (own) {
            window.location.replace("/login");
            return;
          }
        }
      } else if (action === "edit") {
        await update(account.id, { action, profile: userFactory(values) });
      } else {
        await update(account.id, { action });
      }
      close(
        action === "reset"
          ? "Parola a fost resetată. Sesiunile anterioare au fost invalidate."
          : "Modificările au fost salvate.",
      );
    } catch (reason) {
      const message =
        axios.isAxiosError(reason) && reason.response?.data?.error;
      setError(
        typeof message === "string"
          ? message
          : "Operația a eșuat. Încearcă din nou.",
      );
    } finally {
      setBusy(false);
    }
  }

  let buttonLabel = titles[action];
  if (busy) {
    buttonLabel = "Se salvează...";
  } else if (profile) {
    buttonLabel = "Salvează";
  }

  return (
    <Modal.Window
      open
      maxWidth="xs"
      title={
        account ? `${titles[action]} · ${account.username}` : titles[action]
      }
      onClose={busy ? undefined : () => close()}
      actions={
        <>
          <Button disabled={busy} onClick={() => close()}>
            Anulează
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="contained"
            disabled={busy}
            color={action === "deactivate" ? "error" : "primary"}
          >
            {buttonLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} autoComplete="off">
        <Stack spacing={2}>
          {profile && (
            <>
              <ControlledTextField
                control={control}
                name="name"
                label="Nume"
                required
              />
              <ControlledTextField
                control={control}
                name="username"
                label="Username"
                required
              />
              <ControlledAutocomplete
                control={control}
                name="role"
                label="Rol"
                required
                options={roles}
                optionLabel="name"
                disabled={own}
              />
              {/* Asocierea opțională a contului cu angajatul din HR. */}
              <ControlledAutocomplete
                control={control}
                name="employeeId"
                label="Angajat asociat"
                options={availableEmployees}
                optionLabel="name"
                disabled={busy || loadingAssociations || associationError}
              />

              {associationError && (
                <Alert severity="warning">
                  Lista angajaților nu a putut fi încărcată.
                </Alert>
              )}
            </>
          )}
          {action === "create" && (
            <Alert severity="info">
              Conturile obișnuite pornesc fără acces. Atribuie un pachet de
              permisiuni din Acțiuni → Gestionează permisiuni.
            </Alert>
          )}
          {action === "reset" && (
            <Alert severity="warning">
              Toate sesiunile acestui cont vor fi închise. Parola actuală nu
              poate fi afișată.
            </Alert>
          )}
          {passwordForm && (
            <>
              <NewPasswordFields
                helperText={PASSWORD_POLICY_MESSAGE}
                disabled={busy}
              />{" "}
              {!own && (
                <FormControlLabel
                  control={<Checkbox name="temporary" defaultChecked />}
                  label="Cere schimbarea parolei la următoarea autentificare"
                />
              )}
            </>
          )}
          {action === "deactivate" && (
            <Alert severity="warning">
              Accesul va fi oprit și sesiunile închise. Documentele se
              păstrează.
            </Alert>
          )}
          {action === "activate" && (
            <Alert severity="info">
              Utilizatorul se va putea autentifica din nou.
            </Alert>
          )}
          {action === "unlock" && (
            <Alert severity="info">
              Se resetează încercările eșuate ale contului. Limita pe IP rămâne
              activă.
            </Alert>
          )}
          {error && <Alert severity="error">{error}</Alert>}
        </Stack>
      </form>
    </Modal.Window>
  );
}

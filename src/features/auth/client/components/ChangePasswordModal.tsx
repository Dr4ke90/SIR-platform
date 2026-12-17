"use client";

import {
  useEffect,
  useId,
  useState,
  type FormEvent,
} from "react";

import { Alert, Button, Stack } from "@mui/material";

import Modal from "@/shared/components/ui/Modal";
import PasswordField from "@/shared/components/ui/PasswordField";
import NewPasswordFields from "@/shared/components/ui/NewPasswordFields";

import { getFormString } from "@/shared/utils/getFormStrings";

import { useChangePassword } from "../hooks/useChangePassword";
import { ChangePasswordApiError } from "../api/changePassword";

import { validatePasswordPolicy } from "../../utils/passwordPolicy";
import { PASSWORD_POLICY_MESSAGE } from "../../constants/password.constants";

import type { ChangePasswordForm } from "../../types/changePassword.type";

// Componenta părinte controlează închiderea modalei
// și afișarea notificării de succes.
interface ChangePasswordModalProps {
  close: (message?: string) => void;
}

export default function ChangePasswordModal({
  close,
}: ChangePasswordModalProps) {
  // Identificator unic pentru asocierea formularului
  // cu butonul de salvare din footer-ul modalei.
  const formId = useId();

  // Gestionăm mesajele de eroare și blocarea temporară.
  const [error, setError] = useState("");
  const [blockedUntil, setBlockedUntil] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  // Mesajul afișat când este necesară reautentificarea.
  const [reauthenticationMessage, setReauthenticationMessage] =
    useState("");

  // Gestionăm operația de schimbare a parolei.
  const { submitChangePassword, isPending } =
    useChangePassword();

  const isBlocked = remainingSeconds > 0;
  const requiresReauthentication = !!reauthenticationMessage;

  // Actualizăm timpul rămas până la expirarea blocării.
  useEffect(() => {
    if (!blockedUntil) return;

    const timer = window.setInterval(() => {
      const remaining = Math.max(
        0,
        Math.ceil((blockedUntil - Date.now()) / 1000),
      );

      setRemainingSeconds(remaining);

      if (remaining === 0) {
        setBlockedUntil(0);
        setError("");
        window.clearInterval(timer);
      }
    }, 1000);

    // Oprim intervalul la închiderea modalei.
    return () => window.clearInterval(timer);
  }, [blockedUntil]);

  // Formatăm durata blocării în minute și secunde.
  function formatRemainingTime(seconds: number) {
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
      remaining,
    ).padStart(2, "0")}`;
  }

  // Redirecționăm utilizatorul către autentificare.
  function redirectToLogin() {
    window.location.replace("/login");
  }

  // Validăm formularul și transmitem datele către API.
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isPending || isBlocked || requiresReauthentication) {
      return;
    }

    setError("");

    const form = event.currentTarget;
    const formData = new FormData(form);

    // Extragem valorile exclusiv la trimiterea formularului.
    const values: ChangePasswordForm = {
      currentPassword: getFormString(
        formData,
        "currentPassword",
      ),
      newPassword: getFormString(
        formData,
        "newPassword",
      ),
      confirmPassword: getFormString(
        formData,
        "confirmPassword",
      ),
    };

    // Verificăm completarea câmpurilor obligatorii.
    if (
      !values.currentPassword ||
      !values.newPassword ||
      !values.confirmPassword
    ) {
      setError("Completează toate câmpurile obligatorii.");
      return;
    }

    // Aplicăm politica centralizată de validare.
    const validationError = validatePasswordPolicy(
      values.newPassword,
    );

    if (validationError) {
      setError(validationError);
      return;
    }

    // Verificăm confirmarea parolei noi.
    if (values.newPassword !== values.confirmPassword) {
      setError("Parolele introduse nu coincid.");
      return;
    }

    // Prevenim trimiterea unei parole identice cu cea actuală.
    if (values.currentPassword === values.newPassword) {
      setError(
        "Parola nouă trebuie să fie diferită de parola actuală.",
      );
      return;
    }

    try {
      // Transmitem exclusiv câmpurile necesare API-ului.
      const result = await submitChangePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      // Eliminăm parolele din formular după salvare.
      form.reset();

      // Parola a fost schimbată, dar sesiunea
      // nu a putut fi reînnoită.
      if (result.requiresReauthentication) {
        setReauthenticationMessage(result.message);
        return;
      }

      // Închidem modala și transmitem mesajul de succes.
      close(result.message);
    } catch (reason) {
      if (reason instanceof ChangePasswordApiError) {
        // Sesiunea utilizatorului nu mai este validă.
        if (reason.status === 401) {
          form.reset();
          setReauthenticationMessage(reason.message);
          return;
        }

        // Activăm numărătoarea inversă pentru blocarea temporară.
        if (reason.status === 429 && reason.retryAfter) {
          const seconds = reason.retryAfter;

          setBlockedUntil(Date.now() + seconds * 1000);
          setRemainingSeconds(seconds);

          form.reset();
        }

        setError(reason.message);
        return;
      }

      setError(
        "A apărut o eroare neașteptată. Încearcă din nou.",
      );
    }
  }

  return (
    <Modal.Window
      open
      title="Schimbă parola"
      maxWidth="xs"
      onClose={
        isPending || requiresReauthentication
          ? undefined
          : () => close()
      }
      actions={
        requiresReauthentication ? (
          <Button
            variant="contained"
            onClick={redirectToLogin}
          >
            Autentificare
          </Button>
        ) : (
          <>
            <Button
              disabled={isPending}
              onClick={() => close()}
            >
              Anulează
            </Button>

            <Button
              type="submit"
              form={formId}
              variant="contained"
              disabled={isPending || isBlocked}
            >
              {isPending ? "Se salvează..." : "Salvează"}
            </Button>
          </>
        )
      }
    >
      {requiresReauthentication ? (
        <Alert severity="info">
          {reauthenticationMessage}
        </Alert>
      ) : (
        <form id={formId} onSubmit={submit}>
          <Stack spacing={2} sx={{ py: 1 }}>
            {/* Parola utilizată în prezent */}
            <PasswordField
              name="currentPassword"
              label="Parola actuală"
              autoComplete="current-password"
              disabled={isPending || isBlocked}
            />

            {/* Parola nouă și confirmarea acesteia */}
            <NewPasswordFields
              passwordName="newPassword"
              confirmationName="confirmPassword"
              helperText={PASSWORD_POLICY_MESSAGE}
              disabled={isPending || isBlocked}
            />

            {/* Informăm utilizatorul despre revocarea sesiunilor */}
            <Alert severity="info">
              După schimbarea parolei, celelalte sesiuni
              active vor fi închise.
            </Alert>

            {/* Afișăm timpul rămas până la deblocare */}
            {isBlocked && (
              <Alert severity="warning">
                Prea multe încercări.
                <br />
                Poți încerca din nou în{" "}
                <strong>
                  {formatRemainingTime(remainingSeconds)}
                </strong>
              </Alert>
            )}

            {/* Afișăm erorile de validare sau cele primite de la API */}
            {error && !isBlocked && (
              <Alert severity="error">
                {error}
              </Alert>
            )}
          </Stack>
        </form>
      )}
    </Modal.Window>
  );
}
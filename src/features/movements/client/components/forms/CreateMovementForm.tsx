"use client";

import { useEffect, useRef } from "react";

import {
  FormProvider,
  useForm,
  useWatch,
  type FieldPath,
} from "react-hook-form";

import { useUser } from "@/features/auth/client/contexts/AuthContext";
import axios from "axios";

import { Alert, Stack } from "@mui/material";

import MovementFormHeader from "@/features/movements/client/components/forms/MovementFormHeader";
import MovementFormContent from "@/features/movements/client/components/forms/MovementFormContent";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import { createMovementInitialState } from "@/features/movements/states/movementInitialState";

import { buildMovementPayload } from "@/features/movements/utils/buildMovementPayload";

import { useCreateMovement } from "@/features/movements/client/hooks/useCreateMovement";

import type { MovementFormValues } from "@/features/movements/types/movementForm.type";

import type {
  CreateMovementResponse,
  CreateMovementErrorResponse,
} from "@/features/movements/types/createMovement.type";

// Generăm opțiunile selectorului din configurația centralizată.
const MOVEMENT_TYPE_OPTIONS = Object.entries(MOVEMENT_TYPES).map(
  ([id, config]) => ({
    id,
    name: config.label,
  }),
);

// Proprietățile specifice formularului de creare.
interface CreateMovementFormProps {
  onSuccess: (result: CreateMovementResponse) => void;
  onSubmittingChange: (submitting: boolean) => void;
  onSaveDisabledChange: (disabled: boolean) => void;
}

const CreateMovementForm = ({
  onSuccess,
  onSubmittingChange,
  onSaveDisabledChange,
}: Readonly<CreateMovementFormProps>) => {
  const { user } = useUser();

  const methods = useForm<MovementFormValues>({
    defaultValues: createMovementInitialState(),
    mode: "onSubmit",
  });

  const {
    control,
    handleSubmit,
    setError,
    clearErrors,
    formState: { isSubmitting, errors },
  } = methods;

  // Gestionăm salvarea prin TanStack Query.
  const createMovement = useCreateMovement();

  // Prevenim trimiterea simultană a aceluiași formular.
  const submittingRef = useRef(false);

  const isSaving = isSubmitting || createMovement.isPending;

  // Urmărim tipul de mișcare selectat.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Predarea necesită un angajat asociat pentru conturile obișnuite.
  const missingSender = user?.role !== "admin" && !user?.employeeId?.trim();

  // Sincronizăm disponibilitatea butonului de salvare cu modalul.
  useEffect(() => {
    onSaveDisabledChange(movementType === "handover" && missingSender);
  }, [movementType, missingSender, onSaveDisabledChange]);

  // Validăm formularul și transmitem documentul către API.
  const onSubmit = async (values: MovementFormValues) => {
    if (submittingRef.current) return;

    submittingRef.current = true;
    onSubmittingChange(true);

    clearErrors();

    try {
      // Activăm momentan exclusiv predarea echipamentelor.
      if (values.type !== "handover") {
        setError("type", {
          type: "manual",
          message: "Acest tip de mișcare nu este disponibil momentan.",
        });

        return;
      }

      // Construim cererea folosind valorile formularului.
      const payload = buildMovementPayload(values);

      // Blocăm inclusiv trimiterea formularului prin Enter.
      if (values.type === "handover" && missingSender) {
        setError("root.server", {
          type: "manual",
          message:
            "Contul tău nu este asociat unui angajat. Contactează administratorul.",
        });

        return;
      }

      // Așteptăm confirmarea salvării documentului.
      const result = await createMovement.mutateAsync(payload);

      // Transmitem modalului rezultatul operațiunii.
      onSuccess(result);
    } catch (error) {
      // Gestionăm erorile HTTP returnate de server.
      if (axios.isAxiosError<CreateMovementErrorResponse>(error)) {
        const response = error.response?.data;

        const message =
          response?.error ||
          (error.response
            ? "Procesul-verbal nu a putut fi salvat."
            : "Conexiunea cu serverul a fost întreruptă. Verifică dacă documentul a fost salvat înainte de a reîncerca.");

        const field = response?.field;

        // Asociem erorile cunoscute câmpurilor formularului.
        if (
          field &&
          [
            "type",
            "source.employeeId",
            "source.stockroomId",
            "destination.employeeId",
            "destination.projectId",
            "notes",
          ].includes(field)
        ) {
          setError(field as FieldPath<MovementFormValues>, {
            type: "server",
            message,
          });
        }

        // Afișăm și mesajul general, inclusiv pentru
        // erorile asociate articolelor din tabel.
        setError("root.server", {
          type: "server",
          message,
        });

        return;
      }

      // Gestionăm erorile locale de construire a cererii.
      setError("root.server", {
        type: "manual",
        message:
          error instanceof Error
            ? error.message
            : "A apărut o eroare la pregătirea documentului.",
      });
    } finally {
      submittingRef.current = false;
      onSubmittingChange(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        id="create-movement-form"
        onSubmit={handleSubmit(onSubmit)}
        noValidate
      >
        <Stack spacing={2}>
          {/* Informațiile generale ale procesului-verbal */}
          <MovementFormHeader />

          {/* Afișăm erorile generale ale operațiunii */}
          {errors.root?.server?.message && (
            <Alert severity="error">{errors.root.server.message}</Alert>
          )}

          {/* Selectarea tipului de mișcare */}
          <ControlledAutocomplete
            name="type"
            label="Tip mișcare"
            control={control}
            options={MOVEMENT_TYPE_OPTIONS}
            optionLabel="name"
            required
            requiredText="Selectează tipul mișcării."
            disabled={isSaving}
            className="w-full max-w-sm"
          />

          {/* Conținutul dinamic al procesului-verbal */}
          <MovementFormContent />
        </Stack>
      </form>
    </FormProvider>
  );
};

export default CreateMovementForm;

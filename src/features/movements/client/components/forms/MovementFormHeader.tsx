"use client";

import { useState } from "react";
import { Alert, Button, Stack } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";
import ReadOnlyInput from "@/shared/components/ui/ReadOnlyInput";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { useMovementIdPreview } from "@/features/movements/client/hooks/useMovementIdPreview";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";

const MovementFormHeader = () => {
  // Preluăm utilizatorul autentificat.
  const { user } = useUser();

  // Accesăm formularul principal al procesului-verbal.
  const { control } = useFormContext<MovementFormValues>();

  // Urmărim tipul de mișcare selectat.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Păstrăm data deschiderii formularului.
  const [createdAt] = useState(() => new Date());

  // Solicităm numărul estimativ pentru tipul de mișcare selectat.
  const {
    data: previewId,
    isFetching,
    isError,
    error,
    refetch,
  } = useMovementIdPreview(movementType);

  // Stabilim valoarea afișată în funcție de starea cererii.
  const documentId = !movementType
    ? "—"
    : isFetching
      ? "Se încarcă..."
      : isError
        ? "Indisponibil"
        : (previewId ?? "—");

  return (
    <>
      <Stack
        direction={{ xs: "column", md: "row" }}
        spacing={2}
        sx={{
          backgroundColor: "grey.50",
          padding: 2,
          borderRadius: 1,
        }}
      >
        {/* Numărul procesului-verbal */}
        <ReadOnlyInput
          label="Nr. proces-verbal"
          value={documentId}
          className="w-full"
        />

        {/* Data întocmirii documentului */}
        <ReadOnlyInput
          label="Data"
          value={createdAt.toLocaleDateString("ro-RO", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
          })}
          className="w-full"
        />

        {/* Utilizatorul care întocmește documentul */}
        <ReadOnlyInput
          label="Întocmit de"
          value={user?.name ?? "—"}
          className="w-full"
        />
      </Stack>
      {/* Permitem reîncercarea în cazul unei erori de comunicare. */}
      {movementType && isError && (
        <Alert
          severity="error"
          action={
            <Button
              color="inherit"
              size="small"
              disabled={isFetching}
              onClick={() => void refetch()}
            >
              Reîncearcă
            </Button>
          }
        >
          {error.message}
        </Alert>
      )}
    </>
  );
};

export default MovementFormHeader;

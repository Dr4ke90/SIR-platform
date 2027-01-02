"use client";

import { useEffect, useMemo } from "react";
import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { Alert, Box, Divider, Stack, Typography } from "@mui/material";

import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import MovementStockroomFields from "@/features/movements/client/components/forms/MovementStockroomFields";
import { MOVEMENT_FORM_CONFIG } from "@/features/movements/client/configs/movementFormConfig";
import MovementEmployeeFields from "@/features/movements/client/components/forms/MovementEmployeeFields";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";
import MovementEquipmentTable from "@/features/movements/client/components/tables/MovementEquipmentTable";
import MovementEquipmentPicker from "@/features/movements/client/components/forms/MovementEquipmentPicker";

import { useAvailableMovementEquipment } from "@/features/movements/client/hooks/useAvailableMovementEquipment";

import { createMovementItemInitialState } from "@/features/movements/states/movementInitialState";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

const MovementFormContent = () => {
  const { user } = useUser();

  const {
    control,
    getValues,
    setValue,
    formState: { isSubmitting },
  } = useFormContext<MovementFormValues>();

  // Gestionăm lista de echipamente din procesul-verbal.
  const { append, remove } = useFieldArray({
    control,
    name: "items",
  });

  // Preluăm inventarul și echipamentele eligibile.
  const { equipment, availableEquipment, isLoading, isError } =
    useAvailableMovementEquipment();

  // Indexăm echipamentele pentru identificarea rapidă
  // a informațiilor descriptive din tabel.
  const equipmentDetails = useMemo(() => {
    return new Map((equipment ?? []).map((item) => [item.id, item]));
  }, [equipment]);

  // Urmărim tipul de mișcare selectat.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Doar administratorul poate selecta manual predătorul.
  const isAdmin = user?.role === "admin";
  const isHandover = movementType === "handover";

  const showSource = !isHandover || isAdmin;

  // Completăm automat predătorul pentru utilizatorii obișnuiți.
  useEffect(() => {
    if (!isHandover || !user || isAdmin) return;

    setValue("source.employeeId", user.employeeId ?? "", {
      shouldDirty: false,
      shouldValidate: false,
    });
  }, [isHandover, isAdmin, user, setValue]);

  // Adăugăm un echipament în procesul-verbal.
  const handleAddEquipment = (item: EnrichedEquipmentType) => {
    if (isSubmitting) return;

    // Prevenim introducerea aceluiași echipament de mai multe ori.
    const alreadyExists = getValues("items").some(
      (equipment) => equipment.equipmentId === item.id,
    );

    if (alreadyExists) return;

    // Verificăm dacă echipamentul este încă eligibil.
    const isAvailable = availableEquipment.some(
      (equipment) => equipment.id === item.id,
    );

    if (!isAvailable) return;

    // Inițializăm articolul folosind valorile standard ale formularului.
    append(
      {
        ...createMovementItemInitialState(item.id),
        condition: item.status ?? "",
      },
      {
        shouldFocus: false,
      },
    );
  };

  // Eliminăm echipamentul din documentul curent.
  const handleRemoveEquipment = (equipmentId: string) => {
    if (isSubmitting) return;

    const index = getValues("items").findIndex(
      (item) => item.equipmentId === equipmentId,
    );

    if (index !== -1) {
      remove(index);
    }
  };

  // Afișăm conținutul doar după selectarea unei operațiuni.
  if (!movementType) return null;

  // Preluăm configurația corespunzătoare operațiunii.
  const config = MOVEMENT_FORM_CONFIG[movementType];

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: {
          xs: "1fr",
          md: "320px minmax(0, 1fr)",
        },
        gap: 2,
        minHeight: 400,
      }}
    >
      {/* Panoul din stânga pentru participanții la mișcare */}
      <Stack
        spacing={2}
        sx={{
          pr: { xs: 0, md: 2 },
          borderRight: { xs: 0, md: 1 },
          borderColor: { md: "divider" },
        }}
      >
        {/* Informațiile sursei */}
        {showSource && (
          <>
            <Stack spacing={2}>
              {config.source.fields.stockroomId.mode === "hidden" && (
                <Typography
                  variant="subtitle2"
                  color="primary"
                  fontWeight={600}
                >
                  {config.source.title}
                </Typography>
              )}

              {config.source.fields.stockroomId.mode !== "hidden" ? (
                <MovementStockroomFields
                  party="source"
                  config={config.source}
                />
              ) : (
                <MovementEmployeeFields party="source" config={config.source} />
              )}
            </Stack>

            <Divider />
          </>
        )}

        {/* Informăm utilizatorul dacă lipsește asocierea cu angajatul. */}
        {isHandover && user && !isAdmin && !user.employeeId && (
          <Alert severity="warning">
            Contul tău nu este asociat unui angajat. Contactează
            administratorul.
          </Alert>
        )}

        {/* Informațiile destinației */}
        <Stack spacing={2}>
          {/* Ascundem titlul când secțiunea conține doar gestiunea. */}
          {config.destination.fields.stockroomId.mode === "hidden" && (
            <Typography variant="subtitle2" color="primary" fontWeight={600}>
              {config.destination.title}
            </Typography>
          )}
          {/* Afișăm câmpurile corespunzătoare destinației. */}
          {config.destination.fields.stockroomId.mode !== "hidden" ? (
            <MovementStockroomFields
              party="destination"
              config={config.destination}
            />
          ) : (
            <MovementEmployeeFields
              party="destination"
              config={config.destination}
            />
          )}
        </Stack>

        <Divider />

        {/* Selectarea echipamentelor pentru document */}
        {isError ? (
          <Alert severity="error">
            Echipamentele nu au putut fi încărcate.
          </Alert>
        ) : (
          <MovementEquipmentPicker
            key={movementType}
            equipment={availableEquipment}
            onAdd={handleAddEquipment}
            disabled={isLoading || isSubmitting}
          />
        )}
      </Stack>

      {/* Tabelul echipamentelor incluse în procesul-verbal */}
      <Box sx={{ minWidth: 0 }}>
        <MovementEquipmentTable
          movementType={movementType}
          equipmentDetails={equipmentDetails}
          onRemove={handleRemoveEquipment}
        />
      </Box>
    </Box>
  );
};

export default MovementFormContent;

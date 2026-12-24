"use client";

import { useMemo } from "react";
import { Button, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";

import { useForm, useWatch } from "react-hook-form";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import ReadOnlyInput from "@/shared/components/ui/ReadOnlyInput";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

interface MovementEquipmentPickerProps {
  equipment: EnrichedEquipmentType[];
  onAdd: (equipment: EnrichedEquipmentType) => void;
  disabled?: boolean;
}

interface EquipmentPickerValues {
  equipmentId: string;
}

const MovementEquipmentPicker = ({
  equipment,
  onAdd,
  disabled = false,
}: Readonly<MovementEquipmentPickerProps>) => {
  // Gestionăm independent selecția temporară a echipamentului.
  const { control, reset } = useForm<EquipmentPickerValues>({
    defaultValues: {
      equipmentId: "",
    },
  });

  // Urmărim echipamentul selectat.
  const selectedEquipmentId = useWatch({
    control,
    name: "equipmentId",
  });

  // Construim sugestiile pentru căutarea după identificator,
  // model, serie sau IMEI.
  const equipmentOptions = useMemo(
    () =>
      equipment.map((item) => ({
        id: item.id,
        name: [item.id, item.model, item.series, item.imei]
          .filter(Boolean)
          .join(" | "),
      })),
    [equipment],
  );

  // Identificăm echipamentul selectat din lista disponibilă.
  const selectedEquipment = useMemo(
    () => equipment.find((item) => item.id === selectedEquipmentId),
    [equipment, selectedEquipmentId],
  );

  // Adăugăm echipamentul în document și resetăm selectorul.
  const handleAddEquipment = () => {
    if (!selectedEquipment || disabled) return;

    onAdd(selectedEquipment);

    reset({
      equipmentId: "",
    });
  };

  return (
    <Stack spacing={2}>
      <Typography variant="subtitle2" color="primary" fontWeight={600}>
        Adaugă echipament
      </Typography>

      {/* Căutarea echipamentului în lista disponibilă */}
      <ControlledAutocomplete
        name="equipmentId"
        label="Caută echipament"
        control={control}
        options={equipmentOptions}
        optionLabel="name"
        disabled={disabled}
      />

      {/* Afișăm detaliile doar după selectarea echipamentului */}
      {selectedEquipment && (
        <Stack spacing={1.5}>
          <ReadOnlyInput label="Nr. inventar" value={selectedEquipment.id} />

          <ReadOnlyInput label="Tip" value={selectedEquipment.type} />

          <ReadOnlyInput label="Model" value={selectedEquipment.model} />

          <ReadOnlyInput
            label="Serie"
            value={selectedEquipment.series || "—"}
          />

          {/* IMEI este relevant pentru telefoane și tablete */}
          {selectedEquipment.imei && (
            <ReadOnlyInput label="IMEI" value={selectedEquipment.imei} />
          )}

          <ReadOnlyInput
            label="Stare"
            value={selectedEquipment.status || "—"}
          />
        </Stack>
      )}

      {/* Confirmăm adăugarea echipamentului în tabel */}
      <Button
        type="button"
        variant="outlined"
        startIcon={<AddIcon />}
        disabled={!selectedEquipment || disabled}
        onClick={handleAddEquipment}
        fullWidth
      >
        Adaugă
      </Button>
    </Stack>
  );
};

export default MovementEquipmentPicker;

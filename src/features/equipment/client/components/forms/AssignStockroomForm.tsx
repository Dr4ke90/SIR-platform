"use client";

import { Stack } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import ControlledStringAutocomplete from "@/shared/components/ui/ControlledStringAutocomplete";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";
import ReadOnlyInput from "@/shared/components/ui/ReadOnlyInput";

import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import { useDepartments } from "@/features/departments/client/hooks/useDepartments";
import { useLocations } from "@/features/locations/client/hooks/useLocations";

import type {
  AssignStockroomFormValues,
  AssignStockroomStatus,
} from "@/features/equipment/types/assignStockroom.type";

// Statusurile disponibile pentru preluarea în gestiune.
const STATUS_OPTIONS: AssignStockroomStatus[] = ["Disponibil"];

const AssignStockroomForm = () => {
  const { control } = useFormContext<AssignStockroomFormValues>();

  const { data: stockrooms } = useStockrooms();
  const { data: departments } = useDepartments();
  const { data: locations } = useLocations();

  // Urmărim gestiunea selectată în formular.
  const selectedStockroomId = useWatch({
    control,
    name: "stockroomId",
  });

  // Afișăm doar gestiunile pe care utilizatorul le poate administra.
  const availableStockrooms =
    stockrooms?.filter((item) => item.authorized) ?? [];

  // Identificăm gestiunea selectată.
  const selectedStockroom = availableStockrooms.find(
    (item) => item.id === selectedStockroomId,
  );

  // Determinăm automat departamentul și locația gestiunii.
  const selectedDepartment = departments?.find(
    (item) => item.id === selectedStockroom?.departmentId,
  );

  const selectedLocation = locations?.find(
    (item) => item.id === selectedStockroom?.locationId,
  );

  return (
    <Stack spacing={2} className="p-4">
      <ControlledAutocomplete
        name="stockroomId"
        label="Gestiune"
        control={control}
        options={availableStockrooms}
        optionLabel="name"
        required
        requiredText="Selectează o gestiune."
      />

      <ReadOnlyInput
        label="Departament"
        value={selectedDepartment?.name ?? ""}
      />

      <ReadOnlyInput label="Locație" value={selectedLocation?.name ?? ""} />

      <ControlledStringAutocomplete
        name="status"
        label="Status"
        control={control}
        options={STATUS_OPTIONS}
        requiredText="Selectează un status."
      />

      <ControlledTextField
        name="reason"
        label="Motivul operațiunii"
        control={control}
        required
        requiredText="Completează motivul operațiunii."
        multiline
        minRows={3}
      />
    </Stack>
  );
};

export default AssignStockroomForm;

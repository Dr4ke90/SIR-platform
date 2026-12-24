"use client";

import { useMemo } from "react";
import { useFormContext } from "react-hook-form";

import type { MRT_ColumnDef } from "material-react-table";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";

import { MOVEMENT_FORM_CONFIG } from "@/features/movements/client/configs/movementFormConfig";

import type { MovementType } from "@/features/movements/types/movement.type";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";
import type { MovementEquipmentRow } from "@/features/movements/types/movementEquipmentRow.type";

// Modurile de alocare disponibile la predare.
const ASSIGNMENT_MODE_OPTIONS = [
  { id: "mobile", name: "Mobilă" },
  { id: "fixed", name: "Fixă" },
];

// Statusurile disponibile la retur.
const RETURN_STATUS_OPTIONS = [
  { id: "Disponibil", name: "Disponibil" },
  { id: "Defect", name: "Defect" },
];

// Configurăm coloanele în funcție de tipul mișcării.
export function useMovementEquipmentColumns(
  movementType: MovementType,
): MRT_ColumnDef<MovementEquipmentRow>[] {
  const {
    control,
    formState: { isSubmitting },
  } = useFormContext<MovementFormValues>();

  return useMemo<MRT_ColumnDef<MovementEquipmentRow>[]>(() => {
    const config = MOVEMENT_FORM_CONFIG[movementType].equipmentTable;

    // Coloanele comune tuturor tipurilor de mișcare.
    const columns: MRT_ColumnDef<MovementEquipmentRow>[] = [
      {
        accessorKey: "equipmentId",
        header: "Nr. inv.",
        size: 100,
        grow: false,
        enableEditing: false,
      },
      {
        accessorKey: "type",
        header: "Tip",
        size: 120,
        grow: false,
        enableEditing: false,
      },
      {
        accessorKey: "model",
        header: "Model",
        size: 220,
        grow: true,
        enableEditing: false,
      },
      {
        accessorKey: "series",
        header: "Serie",
        size: 150,
        grow: false,
        enableEditing: false,
      },
    ];

    // Starea fizică a echipamentului.
    if (config.showCondition) {
      columns.push({
        accessorKey: "condition",
        header: "Stare",
        size: 150,
        enableClickToCopy: false,
        enableSorting: false,

        Cell: ({ row }) => (
          <ControlledTextField
            name={`items.${row.index}.condition`}
            control={control}
            required
            requiredText="Completează starea."
            disabled={isSubmitting}
            className="w-full"
          />
        ),
      });
    }

    // Modul de alocare este stabilit la predare.
    if (movementType === "handover") {
      columns.push({
        accessorKey: "assignmentMode",
        header: "Alocare",
        size: 160,
        enableClickToCopy: false,
        enableSorting: false,

        Cell: ({ row }) => (
          <ControlledAutocomplete
            name={`items.${row.index}.assignmentMode`}
            control={control}
            options={ASSIGNMENT_MODE_OPTIONS}
            optionLabel="name"
            required
            requiredText="Selectează alocarea."
            disabled={isSubmitting}
            className="w-full"
          />
        ),
      });
    }

    // Statusul echipamentului după recepționarea în gestiune.
    if (config.showReturnStatus) {
      columns.push({
        accessorKey: "returnStatus",
        header: "Status retur",
        size: 170,
        enableClickToCopy: false,
        enableSorting: false,

        Cell: ({ row }) => (
          <ControlledAutocomplete
            name={`items.${row.index}.returnStatus`}
            control={control}
            options={RETURN_STATUS_OPTIONS}
            optionLabel="name"
            required
            requiredText="Selectează statusul."
            disabled={isSubmitting}
            className="w-full"
          />
        ),
      });
    }

    // Motivul defectului se completează doar pentru
    // echipamentele returnate cu statusul Defect.
    if (config.showDefectReason) {
      columns.push({
        accessorKey: "defectReason",
        header: "Motiv defect",
        size: 220,
        enableClickToCopy: false,
        enableSorting: false,

        Cell: ({ row }) => {
          if (row.original.returnStatus !== "Defect") {
            return "—";
          }

          return (
            <ControlledTextField
              name={`items.${row.index}.defectReason`}
              control={control}
              required
              requiredText="Completează motivul defectului."
              disabled={isSubmitting}
              className="w-full"
            />
          );
        },
      });
    }

    // Observațiile individuale ale echipamentului.
    if (config.showNotes) {
      columns.push({
        accessorKey: "notes",
        header: "Observații",
        size: 220,
        grow: true,
        enableClickToCopy: false,
        enableSorting: false,

        Cell: ({ row }) => (
          <ControlledTextField
            name={`items.${row.index}.notes`}
            control={control}
            disabled={isSubmitting}
            className="w-full"
          />
        ),
      });
    }

    return columns;
  }, [movementType, control, isSubmitting]);
}

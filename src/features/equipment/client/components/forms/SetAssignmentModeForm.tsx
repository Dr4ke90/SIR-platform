"use client";

import { Alert, Stack } from "@mui/material";
import { useFormContext, useWatch } from "react-hook-form";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";

import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

import type { SetAssignmentModeFormValues } from "@/features/equipment/types/setAssignmentMode.type";

import { getAssignmentModeLabel } from "@/features/equipment/client/components/AssignmentModeLabel";

// Modurile de alocare disponibile pentru clasificarea echipamentelor.
const ASSIGNMENT_MODE_OPTIONS: {
  id: AssignmentMode;
  name: string;
}[] = [
  {
    id: "mobile",
    name: getAssignmentModeLabel("mobile"),
  },
  {
    id: "fixed",
    name: getAssignmentModeLabel("fixed"),
  },
];

// Explicăm comportamentul fiecărui mod de alocare.
const ASSIGNMENT_MODE_DESCRIPTIONS: Record<AssignmentMode, string> = {
  mobile:
    "Echipamentul urmează angajatul responsabil atunci când acesta își schimbă proiectul sau locația.",

  fixed:
    "Echipamentul rămâne la locația proiectului. Responsabilul poate fi schimbat fără mutarea echipamentului.",
};

const SetAssignmentModeForm = () => {
  const {
    control,
    formState: { isSubmitting },
  } = useFormContext<SetAssignmentModeFormValues>();

  // Urmărim modul de alocare selectat pentru afișarea explicației.
  const assignmentMode = useWatch({
    control,
    name: "assignmentMode",
  });

  return (
    <Stack spacing={2} className="p-4">
      {/* Selectarea modului de alocare */}
      <ControlledAutocomplete
        name="assignmentMode"
        label="Mod de alocare"
        control={control}
        options={ASSIGNMENT_MODE_OPTIONS}
        optionLabel="name"
        required
        requiredText="Selectează modul de alocare."
        disabled={isSubmitting}
      />

      {/* Explicația modului de alocare selectat */}
      {assignmentMode && (
        <Alert severity="info" variant="outlined">
          {ASSIGNMENT_MODE_DESCRIPTIONS[assignmentMode]}
        </Alert>
      )}

      {/* Motivul operațiunii va fi păstrat în istoricul echipamentului */}
      <ControlledTextField
        name="reason"
        label="Motivul operațiunii"
        control={control}
        required
        requiredText="Completează motivul operațiunii."
        multiline
        minRows={3}
        disabled={isSubmitting}
      />
    </Stack>
  );
};

export default SetAssignmentModeForm;

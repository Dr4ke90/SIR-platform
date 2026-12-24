"use client";

import { Stack } from "@mui/material";
import { FormProvider, useForm } from "react-hook-form";
import MovementFormHeader from "@/features/movements/client/components/forms/MovementFormHeader";
import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import { createMovementInitialState } from "@/features/movements/states/movementInitialState";
import MovementFormContent from "@/features/movements/client/components/forms/MovementFormContent";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";

// Generăm opțiunile selectorului din configurația centralizată.
const MOVEMENT_TYPE_OPTIONS = Object.entries(MOVEMENT_TYPES).map(
  ([id, config]) => ({
    id,
    name: config.label,
  }),
);

const CreateMovementForm = () => {
  // Inițializăm formularul comun pentru toate tipurile de mișcare.
  const methods = useForm<MovementFormValues>({
    defaultValues: createMovementInitialState(),
    mode: "onSubmit",
  });

  const {
    control,
    formState: { isSubmitting },
  } = methods;

  return (
    <FormProvider {...methods}>
      <form
        id="create-movement-form"
        onSubmit={(event) => event.preventDefault()}
        noValidate
      >
        <Stack spacing={2}>
          {/* Informațiile generale ale procesului-verbal */}
          <MovementFormHeader />
          {/* Selectarea tipului de mișcare */}
          <ControlledAutocomplete
            name="type"
            label="Tip mișcare"
            control={control}
            options={MOVEMENT_TYPE_OPTIONS}
            optionLabel="name"
            required
            requiredText="Selectează tipul mișcării."
            disabled={isSubmitting}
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

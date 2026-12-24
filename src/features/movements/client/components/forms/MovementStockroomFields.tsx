"use client";

import { useFormContext, useWatch } from "react-hook-form";

import ControlledAutocomplete from "@/shared/components/ui/ControlledAutocomplete";

import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";

import type { MovementFormValues } from "@/features/movements/types/movementForm.type";
import type { MovementPartyConfig } from "@/features/movements/types/movementFormConfig.type";

interface MovementStockroomFieldsProps {
  party: "source" | "destination";
  config: MovementPartyConfig;
}

const MovementStockroomFields = ({
  party,
  config,
}: Readonly<MovementStockroomFieldsProps>) => {
  const {
    control,
    formState: { isSubmitting },
  } = useFormContext<MovementFormValues>();

  const { data: stockrooms, isLoading } = useStockrooms();

  // Urmărim tipul operațiunii.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Identificăm gestiunea opusă pentru transferuri.
  const oppositeParty = party === "source" ? "destination" : "source";

  const oppositeStockroomId = useWatch({
    control,
    name: `${oppositeParty}.stockroomId` as const,
  });

  // Afișăm doar gestiunile autorizate și excludem
  // gestiunea deja selectată la celălalt capăt al transferului.
  const availableStockrooms =
    stockrooms?.filter(
      (item) =>
        item.authorized &&
        (movementType !== "stockroomTransfer" ||
          item.id !== oppositeStockroomId),
    ) ?? [];

  return (
    <ControlledAutocomplete
      name={`${party}.stockroomId`}
      label={config.fields.stockroomId.label}
      control={control}
      options={availableStockrooms}
      optionLabel="name"
      required={config.fields.stockroomId.required}
      requiredText="Selectează o gestiune."
      disabled={isLoading || isSubmitting}
    />
  );
};

export default MovementStockroomFields;

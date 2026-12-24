"use client";

import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import Table from "@/shared/components/ui/table/Table";

import { useMovementEquipmentColumns } from "@/features/movements/client/configs/columns/movementEquipmentColumns";

import { useMovementEquipmentTableConfig } from "@/features/movements/client/configs/tables/movementEquipmentTableConfig";

import type { MovementType } from "@/features/movements/types/movement.type";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";
import type { MovementEquipmentRow } from "@/features/movements/types/movementEquipmentRow.type";
import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

interface MovementEquipmentTableProps {
  movementType: MovementType;
  equipmentDetails: ReadonlyMap<string, EnrichedEquipmentType>;
  onRemove: (equipmentId: string) => void;
}

const MovementEquipmentTable = ({
  movementType,
  equipmentDetails,
  onRemove,
}: Readonly<MovementEquipmentTableProps>) => {
  const {
    control,
    formState: { isSubmitting },
  } = useFormContext<MovementFormValues>();

  // Urmărim modificările echipamentelor din formular.
  const items = useWatch({
    control,
    name: "items",
  });

  // Combinăm informațiile din inventar cu valorile editabile.
  const data = useMemo<MovementEquipmentRow[]>(() => {
    return items.map((item) => {
      const equipment = equipmentDetails.get(item.equipmentId);

      return {
        ...item,
        id: item.equipmentId,
        type: equipment?.type ?? "",
        category: equipment?.category ?? "",
        model: equipment?.model ?? "",
        series: equipment?.series ?? "",
        config: equipment?.config ?? "",
        imei: equipment?.imei,
        simNo: equipment?.simNo,
        simSn: equipment?.simSn,
      };
    });
  }, [items, equipmentDetails]);

  // Generăm coloanele specifice operațiunii.
  const columns = useMovementEquipmentColumns(movementType);

  // Configurăm comportamentul tabelului.
  const tableConfig = useMovementEquipmentTableConfig({
    onRemove,
    isSubmitting,
  });

  return (
    <Table<MovementEquipmentRow>
      columns={columns}
      data={data}
      tableCustomOptions={tableConfig}
    />
  );
};

export default MovementEquipmentTable;

import { MRT_TableOptions } from "material-react-table";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";
import { useUpdateRow } from "@/shared/hooks/rows/useUpdateRow";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { useHandoverSheets } from "@/features/handovers/client/hooks/useHandoverSheets";
import { useReturnSheets } from "@/features/returns/client/hooks/useReturnSheets";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { useHandoversMainColumnsConfig } from "@/features/handovers/client/configs/columns/main/handoverColumnsConfig";
import DetailsPanel from "@/shared/components/layout/DetailsPanel";

export const useMainItEquipmentTableConfig = (): Partial<
  MRT_TableOptions<EquipmentType>
> => {
  const { mutate: updateEquipment } = useUpdateEquipment();
  const onRowUpdate = useUpdateRow(updateEquipment);
  const { data: handoverSheets } = useHandoverSheets();
  const { data: returns } = useReturnSheets();
  const columns = useHandoversMainColumnsConfig();

  return {
    onEditingRowSave: onRowUpdate,

    renderDetailPanel: ({ row }) => {
      if (row.original.pvRef?.length === 0) return null;

      const pvPool = [...(handoverSheets ?? []), ...(returns ?? [])];

      const pvRefIds = new Set(row.original.pvRef);

      const filteredPvPool = pvPool.filter((item) => pvRefIds.has(item.id));

      return (
        <DetailsPanel
          items={filteredPvPool}
          columns={columns}
          tableConfig={detailsTableConfig}
        />
      );
    },

    enableEditing: true,
  };
};

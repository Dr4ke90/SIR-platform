import { buildEquipmentRowPayload } from "../../utils/buildEquipmentRowPayload";
import { MRT_TableOptions } from "material-react-table";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";
import { useUpdateRow } from "@/shared/hooks/rows/useUpdateRow";
import { useHandoverSheets } from "@/features/handovers/client/hooks/useHandoverSheets";
import { useReturnSheets } from "@/features/returns/client/hooks/useReturnSheets";
import DetailsPane from "@/shared/components/layout/DetailsPanel";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { MobileDevicesType } from "@/features/equipment/types/mobileDevices.type";
import { useHandoversMainColumnsConfig } from "@/features/handovers/client/configs/columns/main/handoverColumnsConfig";

export const useMobileDevicesTableConfig = (): Partial<
  MRT_TableOptions<MobileDevicesType>
> => {
  const { mutateAsync: updateEquipment } = useUpdateEquipment();
  const onRowUpdate = useUpdateRow<MobileDevicesType>(updateEquipment, buildEquipmentRowPayload);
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
        <DetailsPane
          items={filteredPvPool}
          columns={columns}
          tableConfig={detailsTableConfig}
        />
      );
    },

    enableEditing: true,
  };
};

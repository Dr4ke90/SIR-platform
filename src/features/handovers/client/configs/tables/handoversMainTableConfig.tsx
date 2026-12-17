import DetailsPanel from "@/shared/components/layout/DetailsPanel";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { MRT_TableOptions } from "material-react-table";
import { detailsEquipmentColumnsConfig } from "@/features/equipment/client/configs/columns/detailsPanel/detailsEquipColumnsConfig";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";

export const useHandoversMainTableConfig = (): Partial<
  MRT_TableOptions<HandoverSheet>
> => {
  const { data: equipments } = useEquipment();
  return {
    renderTopToolbarCustomActions: () => {
      return <TopToolbarActions modalType="create-handover-sheet" />;
    },

    renderDetailPanel: ({ row }) => {
      if (row.original.eqList?.length === 0) return null;

      const items = row.original.eqList!.map((id) =>
        equipments?.find((e) => e.id === id),
      );

      const visible = items.filter((item) => item !== undefined);
      if (!visible.length) return null;
      return (
        <DetailsPanel
          items={visible}
          columns={detailsEquipmentColumnsConfig}
          tableConfig={detailsTableConfig}
        />
      );
    },

    enableEditing: false,
  };
};

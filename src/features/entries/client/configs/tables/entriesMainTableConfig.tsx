import { MRT_TableOptions } from "material-react-table";
import { EntryType } from "@/features/entries/types/entry.type";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import DetailsPanel from "@/shared/components/layout/DetailsPanel";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { detailsEquipmentColumnsConfig } from "@/features/equipment/client/configs/columns/detailsPanel/detailsEquipColumnsConfig";
import { useLegacyUpdateRow } from "@/shared/hooks/rows/useLegacyUpdateRow";
import { useUpdateEntry } from "@/features/entries/client/hooks/useUpdateEntry";

export const useEntriesMainTableConfig = (): Partial<
  MRT_TableOptions<EntryType>
> => {
  const { data: equipmentList } = useEquipment();
  const detailsTableColumns = detailsEquipmentColumnsConfig;
  const { mutateAsync: updateEntry } = useUpdateEntry();

  const onRowUpdate = useLegacyUpdateRow(updateEntry);

  return {
    onEditingRowSave: onRowUpdate,
    renderTopToolbarCustomActions: () => (
      <TopToolbarActions modalType="create-entry-modal" />
    ),

    renderDetailPanel: ({ row }) => {
      if (row.original.items?.length === 0) return null;

      const pvRefIds = new Set(row.original.items);

      const filteredEquipmentList = equipmentList?.filter((item) =>
        pvRefIds.has(item.id),
      );

      return (
        <DetailsPanel
          items={filteredEquipmentList ?? []}
          tableConfig={detailsTableConfig}
          columns={detailsTableColumns}
        />
      );
    },

    enableEditing: true,
  };
};

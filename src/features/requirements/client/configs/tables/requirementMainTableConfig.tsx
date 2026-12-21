import { MRT_RowData, MRT_TableOptions } from "material-react-table";
import DetailsPanel from "@/shared/components/layout/DetailsPanel";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import { Requirement } from "@/features/requirements/types/requiment.type";
import { useLegacyUpdateRow } from "@/shared/hooks/rows/useLegacyUpdateRow";
import { useUpdateRequirement } from "@/features/requirements/client/hooks/useUpdateRequirement";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { detailsResourcesColumnsConfig } from "@/features/requirements/client/configs/columns/detailsPanel/detailsResourcesColumsConfig";

export const useRequirementMainTableConfig = (): Partial<
  MRT_TableOptions<Requirement>
> => {
  const { mutateAsync: updateOneRequirementSheet } = useUpdateRequirement();

  const updateRow = useLegacyUpdateRow<Requirement>(updateOneRequirementSheet);

  return {
    onEditingRowSave: updateRow,

    renderTopToolbarCustomActions: () => (
      <TopToolbarActions modalType="create-requirement" />
    ),

    renderDetailPanel: ({ row }: { row: MRT_RowData }) => (
      <DetailsPanel
        items={row.original.items}
        columns={detailsResourcesColumnsConfig}
        tableConfig={detailsTableConfig}
      />
    ),
  };
};

import { buildEquipmentRowPayload } from "../../utils/buildEquipmentRowPayload";
import { MRT_TableOptions } from "material-react-table";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";
import { useUpdateRow } from "@/shared/hooks/rows/useUpdateRow";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import EquipmentBulkActions from "../../components/EquipmentBulkActions";
import SelectionFooter from "@/shared/components/layout/SelectionFooter";

export const useMainItEquipmentTableConfig = (): Partial<
  MRT_TableOptions<EquipmentListItem>
> => {
  const { mutateAsync: updateEquipment } = useUpdateEquipment();
  const onRowUpdate = useUpdateRow<EquipmentListItem>(
    updateEquipment,
    buildEquipmentRowPayload,
  );

  return {
    enableEditing: true,

    // Detaliile și documentele sunt disponibile
    // în pagina individuală a echipamentului.
    enableExpanding: false,

    enableRowSelection: true,
    enableMultiRowSelection: true,

    enableSelectAll: true,
    selectAllMode: "all",

    onEditingRowSave: onRowUpdate,

    renderTopToolbarCustomActions: ({ table }) => (
      <EquipmentBulkActions table={table} />
    ),

    // Afișăm numărul înregistrărilor selectate în footer-ul tabelului.
    renderBottomToolbarCustomActions: ({ table }) => (
      <SelectionFooter
        selectedCount={table.getFilteredSelectedRowModel().rows.length}
        onClearSelection={() => table.resetRowSelection()}
      />
    ),
  };
};

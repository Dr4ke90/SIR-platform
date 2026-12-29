import { buildEquipmentRowPayload } from "../../utils/buildEquipmentRowPayload";
import { MRT_TableOptions } from "material-react-table";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";
import { useUpdateRow } from "@/shared/hooks/rows/useUpdateRow";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import EquipmentBulkActions from "../../components/EquipmentBulkActions";
import SelectionFooter from "@/shared/components/layout/SelectionFooter";
import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";

interface MainItEquipmentTableConfigProps {
  selectedCount: number;
  selectedEquipment: readonly EquipmentSelectionItem[];
  isSelectionComplete: boolean;
  clearSelection: () => void;
  deselectRows: (ids: readonly string[]) => void;
}

export const useMainItEquipmentTableConfig = ({
  selectedCount,
  selectedEquipment,
  isSelectionComplete,
  clearSelection,
  deselectRows,
}: MainItEquipmentTableConfigProps): Partial<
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

    onEditingRowSave: onRowUpdate,

    // Acțiunile în masă utilizează selecția globală,
    // indiferent de pagina afișată în inventar.
    renderTopToolbarCustomActions: () => (
      <EquipmentBulkActions
        selectedEquipment={selectedEquipment}
        selectedCount={selectedCount}
        isSelectionComplete={isSelectionComplete}
        deselectRows={deselectRows}
      />
    ),

    // Afișăm numărul înregistrărilor selectate în footer-ul tabelului.
    // Afișăm totalul selecțiilor de pe toate paginile.
    renderBottomToolbarCustomActions: () => (
      <SelectionFooter
        selectedCount={selectedCount}
        onClearSelection={clearSelection}
      />
    ),
  };
};

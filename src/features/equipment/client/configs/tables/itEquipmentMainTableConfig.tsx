import { buildEquipmentRowPayload } from "../../utils/buildEquipmentRowPayload";
import { MRT_TableOptions } from "material-react-table";
import { useUpdateEquipment } from "@/features/equipment/client/hooks/useUpdateEquipment";
import { useUpdateRow } from "@/shared/hooks/rows/useUpdateRow";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import EquipmentBulkActions from "../../components/EquipmentBulkActions";
import SelectionFooter from "@/shared/components/layout/SelectionFooter";
import type {
  EquipmentSelection,
  EquipmentSelectionItem,
} from "@/features/equipment/types/equipmentSelection.type";

interface MainItEquipmentTableConfigProps {
  // Starea completă a selecției inventarului.
  selection: EquipmentSelection;

  // Informațiile echipamentelor selectate explicit.
  selectedCount: number;
  selectedEquipment: readonly EquipmentSelectionItem[];
  isSelectionComplete: boolean;

  // Informațiile paginii și rezultatelor filtrate.
  totalCount: number;
  isPageSelected: boolean;

  // Acțiunile disponibile pentru gestionarea selecției.
  onSelectAllMatching?: () => void;
  clearSelection: () => void;
  deselectRows: (ids: readonly string[]) => void;
}

export const useMainItEquipmentTableConfig = ({
  selection,
  selectedCount,
  selectedEquipment,
  isSelectionComplete,
  totalCount,
  isPageSelected,
  onSelectAllMatching,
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

  // Determinăm modul selecției și numărul excluderilor
  // direct din starea centralizată a selecției.
  const isAllMatching = selection.mode === "allMatching";

  const excludedCount =
    selection.mode === "allMatching" ? selection.excludedIds.length : 0;

  return {
    enableEditing: true,

    // Detaliile și documentele sunt disponibile
    // în pagina individuală a echipamentului.
    enableExpanding: false,

    enableRowSelection: true,
    enableMultiRowSelection: true,

    enableSelectAll: true,

    onEditingRowSave: onRowUpdate,

    // Transmitem selecția completă componentei responsabile
    // de verificarea eligibilității operațiunilor în masă.
    renderTopToolbarCustomActions: () => (
      <EquipmentBulkActions
        selection={selection}
        selectedEquipment={selectedEquipment}
        selectedCount={selectedCount}
        isSelectionComplete={isSelectionComplete}
        clearSelection={clearSelection}
        deselectRows={deselectRows}
      />
    ),

    // Afișăm selecția curentă și permitem selectarea
    // tuturor rezultatelor corespunzătoare filtrelor active.
    renderBottomToolbarCustomActions: () => (
      <SelectionFooter
        selectedCount={selectedCount}
        totalCount={totalCount}
        isAllMatching={isAllMatching}
        isPageSelected={isPageSelected}
        excludedCount={excludedCount}
        onSelectAllMatching={onSelectAllMatching}
        onClearSelection={clearSelection}
      />
    ),
  };
};

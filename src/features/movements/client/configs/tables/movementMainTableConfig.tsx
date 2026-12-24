import type { MRT_TableOptions } from "material-react-table";

import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

interface MovementMainTableConfigProps {
  canCreate: boolean;
}

// Configurația tabelului principal de procese-verbale.
export function useMovementMainTableConfig({
  canCreate,
}: MovementMainTableConfigProps): Partial<MRT_TableOptions<MovementListItem>> {
  return {
    // Documentele se gestionează prin formulare dedicate.
    enableEditing: false,

    // Activăm acțiunile individuale după implementarea meniului.
    enableRowActions: false,

    // Procesele-verbale nu necesită momentan selecție multiplă.
    enableRowSelection: false,

    // Păstrăm posibilitatea fixării documentelor în tabel.
    enableRowPinning: true,

    // Detaliile documentului vor fi disponibile în pagina individuală.
    enableExpanding: false,

    // Activăm căutarea în tabel.
    enableGlobalFilter: true,

    // Afișăm implicit documentele cele mai recente.
    initialState: {
      density: "compact",
      showGlobalFilter: true,

      sorting: [
        {
          id: "date",
          desc: true,
        },
      ],
    },

    // Reutilizăm butonul standard de adăugare.
    renderTopToolbarCustomActions: () =>
      canCreate ? <TopToolbarActions modalType="create-movement" /> : null,
  };
}

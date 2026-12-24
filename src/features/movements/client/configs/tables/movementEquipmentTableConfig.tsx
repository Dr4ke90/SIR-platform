import { IconButton, Tooltip, Typography } from "@mui/material";

import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";

import type { MRT_TableOptions } from "material-react-table";

import type { MovementEquipmentRow } from "@/features/movements/types/movementEquipmentRow.type";

interface MovementEquipmentTableConfigProps {
  onRemove: (equipmentId: string) => void;
  isSubmitting: boolean;
}

// Configurația tabelului de echipamente din procesul-verbal.
export function useMovementEquipmentTableConfig({
  onRemove,
  isSubmitting,
}: Readonly<MovementEquipmentTableConfigProps>): Partial<
  MRT_TableOptions<MovementEquipmentRow>
> {
  return {
    // Identificăm fiecare rând prin numărul de inventar.
    getRowId: (row) => row.equipmentId,

    // Editarea se realizează direct prin câmpurile formularului.
    enableEditing: false,

    // Dezactivăm funcționalitățile inutile în formular.
    enableRowSelection: false,
    enableRowPinning: false,
    enableExpanding: false,
    enableExpandAll: false,
    enableColumnActions: false,
    enableColumnFilters: false,

    // Permitem căutarea și sortarea echipamentelor.
    enableGlobalFilter: true,
    enableSorting: true,

    // Configurăm paginarea și bara inferioară.
    enablePagination: true,
    enableBottomToolbar: true,

    // Păstrăm coloana de acțiuni în partea dreaptă.
    enableRowActions: true,
    positionActionsColumn: "last",

    // Configurația inițială a tabelului.
    initialState: {
      density: "compact",
      showGlobalFilter: true,
    },

    // Adaptăm dimensiunea tabelului la interiorul modalului.
    muiTableContainerProps: {
      sx: {
        minHeight: 350,
        maxHeight: "45vh",
        overflowY: "auto",
        overflowX: "auto",
      },
    },

    // Personalizăm câmpul de căutare.
    muiSearchTextFieldProps: {
      placeholder: "Caută echipament...",
      size: "small",
      variant: "outlined",
    },

    // Eliminăm echipamentul exclusiv din procesul-verbal curent.
    renderRowActions: ({ row }) => (
      <Tooltip title="Elimină din procesul-verbal">
        <span>
          <IconButton
            type="button"
            size="small"
            color="error"
            disabled={isSubmitting}
            aria-label={`Elimină ${row.original.equipmentId}`}
            onClick={(event) => {
              event.stopPropagation();
              onRemove(row.original.equipmentId);
            }}
          >
            <DeleteOutlineIcon fontSize="small" />
          </IconButton>
        </span>
      </Tooltip>
    ),

    // Afișăm numărul total de echipamente din document.
    renderBottomToolbarCustomActions: ({ table }) => (
      <Typography
        variant="body2"
        sx={{
          px: 2,
          display: "flex",
          alignItems: "center",
          gap: 0.5,
        }}
      >
        Total echipamente:
        <strong>{table.options.data.length}</strong>
      </Typography>
    ),

    // Mesajele afișate când tabelul este gol.
    localization: {
      noRecordsToDisplay: "Nu au fost adăugate echipamente.",
      noResultsFound: "Nu au fost găsite echipamente.",
    },
  };
}

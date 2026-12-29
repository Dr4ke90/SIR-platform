"use client";

import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";

import CloseIcon from "@mui/icons-material/Close";

interface SelectionFooterProps {
  // Numărul total de înregistrări selectate.
  selectedCount: number;

  // Numărul total de rezultate corespunzătoare filtrelor.
  totalCount?: number;

  // Starea selecției globale.
  isAllMatching?: boolean;

  // Indică selectarea integrală a paginii curente.
  isPageSelected?: boolean;

  // Numărul înregistrărilor excluse din selecția globală.
  excludedCount?: number;

  // Acțiunile disponibile pentru gestionarea selecției.
  onSelectAllMatching?: () => void;
  onClearSelection: () => void;
}

const SelectionFooter = ({
  selectedCount,
  totalCount = 0,
  isAllMatching = false,
  isPageSelected = false,
  excludedCount = 0,
  onSelectAllMatching,
  onClearSelection,
}: Readonly<SelectionFooterProps>) => {
  // Oferim selecția globală când pagina curentă este selectată
  // integral și există rezultate suplimentare.
  const canSelectAllMatching =
    !isAllMatching &&
    isPageSelected &&
    selectedCount > 0 &&
    totalCount > selectedCount &&
    Boolean(onSelectAllMatching);

  return (
    <Box className="flex flex-wrap items-center gap-1 px-2">
      {(selectedCount > 0 || isAllMatching) && (
        <>
          {/* Numărul total de înregistrări selectate */}
          <Typography
            variant="body2"
            aria-live="polite"
            sx={{
              fontWeight: 500,
              color: "primary.main",
              whiteSpace: "nowrap",
            }}
          >
            {selectedCount.toLocaleString("ro-RO")}{" "}
            {selectedCount === 1
              ? "înregistrare selectată"
              : "înregistrări selectate"}
          </Typography>

          {/* Selectarea tuturor rezultatelor filtrate */}
          {canSelectAllMatching && (
            <Button
              size="small"
              variant="text"
              onClick={onSelectAllMatching}
              sx={{
                textTransform: "none",
                fontSize: 13,
                fontWeight: 500,
              }}
            >
              Selectează toate rezultatele ({totalCount.toLocaleString("ro-RO")}
              )
            </Button>
          )}

          {/* Numărul înregistrărilor excluse din selecția globală */}
          {isAllMatching && excludedCount > 0 && (
            <Typography
              variant="body2"
              sx={{
                color: "text.secondary",
                whiteSpace: "nowrap",
              }}
            >
              · {excludedCount.toLocaleString("ro-RO")}{" "}
              {excludedCount === 1 ? "exclusă" : "excluse"}
            </Typography>
          )}

          {/* Anularea selecției globale */}
          {isAllMatching ? (
            <Button
              size="small"
              variant="text"
              color="inherit"
              onClick={onClearSelection}
              sx={{
                textTransform: "none",
                fontSize: 13,
              }}
            >
              Anulează selecția
            </Button>
          ) : (
            <Tooltip title="Anulează selecția">
              <IconButton
                size="small"
                aria-label="Anulează selecția"
                onClick={onClearSelection}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </>
      )}
    </Box>
  );
};

export default SelectionFooter;

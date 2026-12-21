"use client";

import { Box, IconButton, Tooltip, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

interface SelectionFooterProps {
  selectedCount: number;
  onClearSelection: () => void;
}

const SelectionFooter = ({
  selectedCount,
  onClearSelection,
}: Readonly<SelectionFooterProps>) => {
  return (
    <Box className="flex items-center gap-1 px-2">
      {selectedCount > 0 && (
        <>
          <Typography
            variant="body2"
            sx={{ fontWeight: 500, color: "primary.main" }}
          >
            {selectedCount}{" "}
            {selectedCount === 1
              ? "înregistrare selectată"
              : "înregistrări selectate"}
          </Typography>

          <Tooltip title="Anulează selecția">
            <IconButton
              size="small"
              aria-label="Anulează selecția"
              onClick={onClearSelection}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </>
      )}
    </Box>
  );
};

export default SelectionFooter;

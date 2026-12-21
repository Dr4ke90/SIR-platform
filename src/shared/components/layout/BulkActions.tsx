"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import {
  Box,
  Button,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
} from "@mui/material";

import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

// Configurația unei acțiuni disponibile pentru selecția curentă.
export interface BulkAction {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

interface BulkActionsProps {
  selectedCount: number;
  actions: BulkAction[];
}

const BulkActions = ({
  selectedCount,
  actions,
}: Readonly<BulkActionsProps>) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const isOpen = Boolean(anchorEl);

  const handleOpen = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleClose = () => {
    setAnchorEl(null);
  };

  const handleAction = (action: BulkAction) => {
    handleClose();
    action.onClick();
  };

  return (
    <Box className="flex items-center gap-2">
      {/* Butonul pentru deschiderea meniului */}
      {actions.length > 0 && (
        <Button
          variant="outlined"
          size="small"
          onClick={handleOpen}
          endIcon={<KeyboardArrowDownIcon />}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          sx={{ textTransform: "none" }}
          disabled={selectedCount === 0}
        >
          Acțiuni în masă
        </Button>
      )}

      <Menu anchorEl={anchorEl} open={isOpen} onClose={handleClose}>
        {actions.map((action) => (
          <MenuItem
            key={action.id}
            disabled={action.disabled}
            onClick={() => handleAction(action)}
          >
            {action.icon && <ListItemIcon>{action.icon}</ListItemIcon>}

            <ListItemText>{action.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </Box>
  );
};

export default BulkActions;

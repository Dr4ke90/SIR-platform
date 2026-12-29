"use client";

import { useState, type MouseEvent, type ReactNode } from "react";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Typography,
} from "@mui/material";

import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";

// ============================================================
// CONFIGURAȚIA ACȚIUNILOR
// ============================================================

// Configurația unei acțiuni disponibile pentru selecția curentă.
export interface BulkAction {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}

// Proprietățile componentei reutilizabile.
interface BulkActionsProps {
  selectedCount: number;
  actions: BulkAction[];

  // Notificăm componenta părinte la schimbarea stării meniului.
  onOpenChange?: (open: boolean) => void;

  // Stările opționale ale operațiunilor asincrone.
  isLoading?: boolean;
  errorMessage?: string | null;
  warningMessage?: string | null;
}

// ============================================================
// COMPONENTA PRINCIPALĂ
// ============================================================

const BulkActions = ({
  selectedCount,
  actions,
  onOpenChange,
  isLoading = false,
  errorMessage,
  warningMessage,
}: Readonly<BulkActionsProps>) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const isOpen = Boolean(anchorEl);

  // Blocăm acțiunile până la finalizarea verificărilor.
  const isBlocked =
    isLoading || Boolean(errorMessage) || Boolean(warningMessage);

  // Deschidem meniul și notificăm componenta părinte.
  const handleOpen = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
    onOpenChange?.(true);
  };

  // Închidem meniul și notificăm componenta părinte.
  const handleClose = () => {
    setAnchorEl(null);
    onOpenChange?.(false);
  };

  // Executăm exclusiv acțiunile disponibile.
  const handleAction = (action: BulkAction) => {
    if (isBlocked || action.disabled || selectedCount === 0) {
      return;
    }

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

      {/* Meniul acțiunilor disponibile */}
      <Menu
        anchorEl={anchorEl}
        open={isOpen}
        onClose={handleClose}
        slotProps={{
          paper: {
            sx: {
              minWidth: 240,
              maxWidth: 380,
            },
          },
        }}
      >
        {/* Indicatorul verificării în desfășurare */}
        {isLoading && (
          <Box
            role="status"
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1.5,
              px: 2,
              py: 1.5,
            }}
          >
            <CircularProgress size={18} />

            <Typography variant="body2">Se verifică selecția...</Typography>
          </Box>
        )}

        {/* Mesajele de eroare */}
        {!isLoading && errorMessage && (
          <Box sx={{ px: 1, py: 0.5 }}>
            <Alert severity="error">{errorMessage}</Alert>
          </Box>
        )}

        {/* Avertismentele operațiunilor */}
        {!isLoading && !errorMessage && warningMessage && (
          <Box sx={{ px: 1, py: 0.5 }}>
            <Alert severity="warning">{warningMessage}</Alert>
          </Box>
        )}

        {/* Acțiunile configurate de modulul consumator */}
        {!isBlocked &&
          actions.map((action) => (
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

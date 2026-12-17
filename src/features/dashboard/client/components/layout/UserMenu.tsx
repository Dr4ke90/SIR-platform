"use client";

import { useState, type MouseEvent } from "react";

import {
  Alert,
  Box,
  Button,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Snackbar,
} from "@mui/material";

import {
  AccountCircleOutlined,
  KeyboardArrowDown,
  KeyboardArrowUp,
  LockOutlined,
  Logout,
} from "@mui/icons-material";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import ChangePasswordModal from "@/features/auth/client/components/ChangePasswordModal";

// Gestionăm meniul și acțiunile utilizatorului autentificat.
export default function UserMenu() {
  const {
    user,
    logout,
    logoutFailed,
    isLoggingOut,
  } = useUser();

  // Elementul de ancorare pentru meniul dropdown.
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(
    null,
  );

  // Gestionăm vizibilitatea modalei de schimbare a parolei.
  const [passwordModalOpen, setPasswordModalOpen] =
    useState(false);

  // Mesajul afișat după finalizarea unei operații.
  const [notice, setNotice] = useState("");

  const menuOpen = Boolean(anchorEl);

  // Meniul este disponibil exclusiv utilizatorilor autentificați.
  if (!user) return null;

  // Deschidem meniul în dreptul butonului utilizatorului.
  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    setAnchorEl(event.currentTarget);
  }

  // Închidem meniul dropdown.
  function closeMenu() {
    setAnchorEl(null);
  }

  // Deschidem formularul de schimbare a parolei.
  function openPasswordModal() {
    closeMenu();
    setPasswordModalOpen(true);
  }

  // Închidem formularul și afișăm eventualul mesaj de succes.
  function closePasswordModal(message?: string) {
    setPasswordModalOpen(false);

    if (message) {
      setNotice(message);
    }
  }

  // Folosim mecanismul existent de deconectare.
  function handleLogout() {
    closeMenu();
    logout();
  }

  return (
    <Box className="flex items-center mr-10">
      {/* Butonul principal al utilizatorului */}
      <Button
        id="user-menu-button"
        color="inherit"
        onClick={openMenu}
        disabled={isLoggingOut}
        aria-controls={menuOpen ? "user-menu" : undefined}
        aria-haspopup="true"
        aria-expanded={menuOpen ? "true" : undefined}
        startIcon={<AccountCircleOutlined />}
        endIcon={
          menuOpen ? (
            <KeyboardArrowUp />
          ) : (
            <KeyboardArrowDown />
          )
        }
        sx={{
          textTransform: "none",
          fontSize: "16px",
          fontWeight: 500,
        }}
      >
        {isLoggingOut ? "Deconectare..." : user.name}
      </Button>

      {/* Meniul cu acțiunile utilizatorului */}
      <Menu
        id="user-menu"
        anchorEl={anchorEl}
        open={menuOpen}
        onClose={closeMenu}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
        transformOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        slotProps={{
          paper: {
            sx: {
              minWidth: 220,
              mt: 1,
              borderRadius: 2,
            },
          },
          list: {
            "aria-labelledby": "user-menu-button",
          },
        }}
      >
        {/* Schimbarea parolei proprii */}
        <MenuItem onClick={openPasswordModal}>
          <ListItemIcon>
            <LockOutlined fontSize="small" />
          </ListItemIcon>

          <ListItemText>
            Schimbă parola
          </ListItemText>
        </MenuItem>

        <Divider />

        {/* Deconectarea utilizatorului */}
        <MenuItem
          onClick={handleLogout}
          disabled={isLoggingOut}
          sx={{ color: "error.main" }}
        >
          <ListItemIcon>
            <Logout fontSize="small" color="error" />
          </ListItemIcon>

          <ListItemText>
            Deconectare
          </ListItemText>
        </MenuItem>
      </Menu>

      {/* Formularul pentru schimbarea parolei */}
      {passwordModalOpen && (
        <ChangePasswordModal close={closePasswordModal} />
      )}

      {/* Notificarea de succes */}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={4500}
        onClose={() => setNotice("")}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "right",
        }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setNotice("")}
        >
          {notice}
        </Alert>
      </Snackbar>

      {/* Notificarea în cazul unei erori de deconectare */}
      <Snackbar
        open={logoutFailed}
        anchorOrigin={{
          vertical: "bottom",
          horizontal: "center",
        }}
      >
        <Alert severity="error" variant="filled">
          Deconectarea a eșuat. Reîncearcă.
        </Alert>
      </Snackbar>
    </Box>
  );
}
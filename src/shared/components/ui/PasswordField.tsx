"use client";

import { useState } from "react";

import {
  TextField,
  IconButton,
  InputAdornment,
} from "@mui/material";

import {
  Visibility,
  VisibilityOff,
} from "@mui/icons-material";

interface PasswordFieldProps {
  name: string;
  label: string;
  required?: boolean;
  disabled?: boolean;
  helperText?: string;
  error?: boolean;
  autoComplete?: "current-password" | "new-password";
}

// Câmp reutilizabil pentru introducerea parolelor.
// Valoarea parolei rămâne în formularul local.
export default function PasswordField({
  name,
  label,
  required = true,
  disabled = false,
  helperText,
  error = false,
  autoComplete = "new-password",
}: PasswordFieldProps) {
  // Gestionăm exclusiv vizibilitatea parolei.
  const [showPassword, setShowPassword] = useState(false);

  return (
    <TextField
      fullWidth
      size="small"
      name={name}
      label={label}
      required={required}
      disabled={disabled}
      error={error}
      helperText={helperText}
      autoComplete={autoComplete}
      type={showPassword ? "text" : "password"}
      slotProps={{
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                type="button"
                edge="end"
                size="small"
                disabled={disabled}
                aria-label={
                  showPassword
                    ? `Ascunde ${label.toLowerCase()}`
                    : `Afișează ${label.toLowerCase()}`
                }
                aria-pressed={showPassword}
                onClick={() =>
                  setShowPassword((previous) => !previous)
                }
                onMouseDown={(event) => {
                  // Păstrăm focusul în câmpul de parolă.
                  event.preventDefault();
                }}
              >
                {showPassword ? (
                  <VisibilityOff fontSize="small" />
                ) : (
                  <Visibility fontSize="small" />
                )}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
}
"use client";

import { useState, type KeyboardEvent } from "react";
import {
  Box,
  TextField,
  IconButton,
  Tooltip,
  CircularProgress,
} from "@mui/material";

import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";

interface InlineCreateFieldProps {
  label: string;
  placeholder?: string;
  onSave: (value: string) => Promise<void>;
  onCancel: () => void;
}

const InlineCreateField = ({
  label,
  placeholder,
  onSave,
  onCancel,
}: Readonly<InlineCreateFieldProps>) => {
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Validăm denumirea și executăm operațiunea de salvare.
  const handleSave = async () => {
    if (isSaving) return;

    const trimmedValue = value.trim();

    if (!trimmedValue) {
      setError("Denumirea este obligatorie.");
      return;
    }

    try {
      setIsSaving(true);
      setError("");

      await onSave(trimmedValue);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Salvarea a eșuat.");
    } finally {
      setIsSaving(false);
    }
  };

  // Permitem salvarea cu Enter și anularea cu Escape.
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();

      void handleSave();
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();

      if (!isSaving) onCancel();
    }
  };

  return (
    <Box className="flex items-center gap-1">
      {/* Câmpul pentru introducerea denumirii */}
      <TextField
        autoFocus
        fullWidth
        required
        size="small"
        label={label}
        placeholder={placeholder}
        value={value}
        disabled={isSaving}
        error={!!error}
        helperText={error}
        onKeyDown={handleKeyDown}
        onChange={(event) => {
          setValue(event.target.value);
          setError("");
        }}
      />

      {/* Confirmarea creării */}
      <Tooltip title="Salvează">
        <IconButton
          type="button"
          color="success"
          size="small"
          aria-label="Salvează"
          disabled={isSaving}
          onClick={handleSave}
        >
          {isSaving ? (
            <CircularProgress size={20} color="inherit" />
          ) : (
            <CheckIcon />
          )}
        </IconButton>
      </Tooltip>

      {/* Anularea creării */}
      <Tooltip title="Anulează">
        <IconButton
          type="button"
          color="error"
          size="small"
          aria-label="Anulează"
          disabled={isSaving}
          onClick={onCancel}
        >
          <CloseIcon />
        </IconButton>
      </Tooltip>
    </Box>
  );
};

export default InlineCreateField;

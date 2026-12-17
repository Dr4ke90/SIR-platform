import { Stack } from "@mui/material";

import PasswordField from "./PasswordField";

interface NewPasswordFieldsProps {
  passwordName?: string;
  confirmationName?: string;
  helperText?: string;
  disabled?: boolean;
}

// Grup reutilizabil pentru introducerea și confirmarea
// unei parole noi.
export default function NewPasswordFields({
  passwordName = "password",
  confirmationName = "confirmation",
  helperText,
  disabled = false,
}: NewPasswordFieldsProps) {
  return (
    <Stack spacing={2} sx={{ py: 1 }}>
      {/* Introducerea parolei noi */}
      <PasswordField
        name={passwordName}
        label="Parolă nouă"
        autoComplete="new-password"
        helperText={helperText}
        disabled={disabled}
      />

      {/* Confirmarea parolei noi */}
      <PasswordField
        name={confirmationName}
        label="Confirmă parola nouă"
        autoComplete="new-password"
        disabled={disabled}
      />
    </Stack>
  );
}

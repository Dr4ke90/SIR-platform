// Datele introduse de utilizator în formular.
export interface ChangePasswordForm {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// Datele transmise către API pentru schimbarea parolei.
export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// Răspunsul API în cazul unei operații reușite.
export interface ChangePasswordSuccess {
  success: true;
  message: string;
  requiresReauthentication: boolean;
}

// Răspunsul API în cazul unei erori.
export interface ChangePasswordError {
  success: false;
  error: string;
  retryAfter?: number;
}

// Rezultatul operației de schimbare a parolei.
export type ChangePasswordResponse =
  | ChangePasswordSuccess
  | ChangePasswordError;

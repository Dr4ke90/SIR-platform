// Datele de afișare ale contului de utilizator.
// Excludem parola și proprietățile interne ale sesiunii.
export interface User {
  id: string;
  name: string;
  username: string;

  // Referința către angajatul asociat din modulul HR.
  employeeId?: string | null;

  createdBy: string;
  role: string;
  active: boolean;
  blockedUntil: number;
  lastLoginAt: string | null;
}

// Proprietățile modificabile ale profilului de utilizator.
export type UserProfile = Pick<
  User,
  "name" | "username" | "employeeId" | "role"
>;

// Informațiile necesare stabilirii unei parole.
export type CredentialsInput = {
  password: string;
  mustChangePassword: boolean;
};

// Operațiunile administrative disponibile pentru un cont.
export type UserAction =
  | "edit"
  | "reset"
  | "unlock"
  | "activate"
  | "deactivate";
// Structura cererilor de modificare a unui cont.
export type UserChange =
  | { action: "edit"; profile: UserProfile }
  | ({ action: "reset" } & CredentialsInput)
  | { action: "unlock" | "activate" | "deactivate" };

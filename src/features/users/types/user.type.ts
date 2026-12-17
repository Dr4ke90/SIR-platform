// Datele de afișare nu conțin niciodată parola sau versiunea internă a sesiunii.
export interface User {
  id: string;
  name: string;
  username: string;
  createdBy: string;
  role: string;
  active: boolean;
  blockedUntil: number;
  lastLoginAt: string | null;
}

export type UserProfile = Pick<User, "name" | "username" | "role">;
export type CredentialsInput = { password: string; mustChangePassword: boolean };
export type UserAction = "edit" | "reset" | "unlock" | "activate" | "deactivate";
export type UserChange =
  | { action: "edit"; profile: UserProfile }
  | ({ action: "reset" } & CredentialsInput)
  | { action: "unlock" | "activate" | "deactivate" };

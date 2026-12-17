export const modules = {
  auth: "Autentificare",
  users: "Utilizatori",
  permissions: "Permisiuni",
};

// Modulul este determinat de acțiune, niciodată de corpul cererii.
export const events = {
  login: ["auth", "Autentificare"],
  failed: ["auth", "Autentificare respinsă"],
  limited: ["auth", "Limită de încercări atinsă"],
  logout: ["auth", "Deconectare"],
  revoke: ["auth", "Revocare sesiuni"],
  passwordChanged: ["auth", "Înlocuire parolă temporară"],
  ownPasswordChanged: ["auth", "Schimbare parolă proprie"],
  create: ["users", "Creare cont"],
  edit: ["users", "Editare cont"],
  reset: ["users", "Resetare parolă"],
  unlock: ["users", "Deblocare cont"],
  activate: ["users", "Activare cont"],
  deactivate: ["users", "Dezactivare cont"],
  assign: ["permissions", "Atribuire permisiuni"],
  roleCreated: ["permissions", "Creare pachet de permisiuni"],
  roleEdited: ["permissions", "Editare pachet de permisiuni"],
  roleDeleted: ["permissions", "Ștergere pachet de permisiuni"],
} as const satisfies Record<string, readonly [keyof typeof modules, string]>;

export type Action = keyof typeof events;

export interface AuditRow {
  id: string;
  at: string;
  actor?: string;
  user?: string;
  packageId?: string;
  action: Action;
  changes: string[];
}

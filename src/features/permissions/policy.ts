// Matricea include doar acțiunile disponibile în API-ul CORAL.
export const modules = {
  employees: "Angajați",
  projects: "Proiecte",
  requirements: "Necesar",
  entries: "Intrări",
  handovers: "Predări",
  returns: "Retururi",
  equipment: "Echipamente IT",
  tablets: "Tablete",
  phones: "Telefoane",
  components: "Componente interne",
} as const;
export const actions = {
  view: "Vizualizare",
  create: "Creare",
  edit: "Editare",
  delete: "Ștergere",
  export: "Export DOCX",
} as const;
export type Resource = keyof typeof modules;
export type Action = keyof typeof actions;
export type Permission = `${Resource}.${Action}`;
export type Access = { role: string; rights?: Permission[] };
export type PermissionPackage = {
  id: string;
  name: string;
  rights: Permission[];
};
export type PermissionAssignment = {
  packageId: string;
  allow: Permission[];
  deny: Permission[];
};
export type PermissionCatalog = {
  packages: PermissionPackage[];
  accounts: Record<string, PermissionAssignment>;
};

export const resources = Object.keys(modules) as Resource[];
export const operations = Object.keys(actions) as Action[];
export const inventory: Resource[] = ["equipment", "phones", "tablets"];
export const routes: Record<string, Resource> = {
  angajati: "employees",
  proiecte: "projects",
  necesar: "requirements",
  intrari: "entries",
  predare: "handovers",
  retur: "returns",
  "echipament-it": "equipment",
  tablete: "tablets",
  telefoane: "phones",
};

export const permissions = resources.flatMap((resource) =>
  operations
    .filter((action) => {
      if (action === "delete") return resource === "components";
      if (action === "export")
        return ["requirements", "handovers", "returns"].includes(resource);
      return true;
    })
    .map((action): Permission => `${resource}.${action}`),
);

export const defaultPermissionPackages: PermissionPackage[] = [
  { id: "none", name: "Fără acces", rights: [] },
  { id: "standard", name: "Standard", rights: permissions },
  {
    id: "viewer",
    name: "Vizualizare",
    rights: permissions.filter((p) => p.endsWith(".view")),
  },
];

export function validRights(input: unknown): input is Permission[] {
  return (
    Array.isArray(input) &&
    input.length <= permissions.length &&
    input.every((p) => permissions.includes(p)) &&
    new Set(input).size === input.length
  );
}

// O interdicție explicită are prioritate. Orice acțiune necesită și vizualizare.
export function getEffectivePermissions(
  profile: PermissionPackage | undefined,
  assignment: PermissionAssignment,
): Permission[] {
  if (!profile || profile.id !== assignment.packageId) return [];
  const allowed = new Set([...profile.rights, ...assignment.allow]);
  for (const right of assignment.deny) allowed.delete(right);
  const selected = permissions.filter(
    (p) =>
      allowed.has(p) && allowed.has(`${p.split(".")[0]}.view` as Permission),
  );
  // Nu acordăm automat acces la alte module printr-un formular.
  return selected.filter((p) => {
    if (p === "entries.create")
      return inventory.some((r) => selected.includes(`${r}.create`));
    if (p === "handovers.create" || p === "returns.create") {
      return (
        selected.includes("employees.view") &&
        selected.includes("projects.view") &&
        inventory.some((r) => selected.includes(`${r}.edit`))
      );
    }
    if (p === "requirements.create") return selected.includes("projects.view");
    return true;
  });
}

export function can(
  user: Access | null,
  resource: Resource,
  action: Action = "view",
) {
  return (
    user?.role === "admin" ||
    (user?.role === "user" && !!user.rights?.includes(`${resource}.${action}`))
  );
}

// Selectoarele din documente primesc exclusiv ID-ul și numele conturilor.
export function needsDirectory(user: Access | null) {
  return (
    user?.role === "admin" ||
    can(user, "entries", "create") ||
    can(user, "requirements", "create") ||
    can(user, "handovers", "create") ||
    can(user, "returns", "create")
  );
}

export function device(item: {
  type?: string;
  category?: string;
  id?: string;
}): Resource {
  if (
    item.type === "Telefon" ||
    item.category === "Telefoane" ||
    item.id?.startsWith("CTM")
  )
    return "phones";
  if (
    item.type === "Tableta" ||
    item.category === "Tablete" ||
    item.id?.startsWith("CTB")
  )
    return "tablets";
  return "equipment";
}

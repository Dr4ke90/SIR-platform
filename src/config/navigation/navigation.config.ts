import { inventory } from "@/features/permissions/policy";
import type { ModuleId, NavigationModule } from "./navigation.types";

// Folosim aceleași adrese în navigare, formulare și legăturile dintre tabele.
export const paths = {
  equipment: "/inventar/echipamente-it",
  requirements: "/aprovizionare/cereri-materiale",
  entries: "/aprovizionare/achizitii",
  handovers: "/miscari/predare",
  returns: "/miscari/retur",
  employees: "/hr/angajati",
  projects: "/organizare/proiecte",
  users: "/admin/utilizatori",
  permissions: "/admin/permisiuni",
  history: "/admin/istoric",
} as const;

// Ordinea secțiunilor stabilește prima destinație permisă la intrarea în modul.
export const navigation: Record<ModuleId, NavigationModule> = {
  inventory: {
    label: "Inventar", path: "/inventar",
    sections: [
      { label: "Echipamente IT", path: paths.equipment, access: inventory },
      { label: "Coral Construct", path: "/inventar/coral-construct", access: "planned" },
      { label: "Coral HVAC", path: "/inventar/coral-hvac", access: "planned" },
      { label: "Quantumtech", path: "/inventar/quantumtech", access: "planned" },
      { label: "Coral Facilities", path: "/inventar/coral-facilities", access: "planned" },
    ],
  },
  procurement: {
    label: "Aprovizionare", path: "/aprovizionare",
    sections: [
      { label: "Cereri materiale", path: paths.requirements, access: ["requirements"] },
      { label: "Achiziții", path: paths.entries, access: ["entries"] },
    ],
  },
  movements: {
    label: "Mișcări", path: "/miscari",
    sections: [
      { label: "Predare", path: paths.handovers, access: ["handovers"] },
      { label: "Retur", path: paths.returns, access: ["returns"] },
    ],
  },
  hr: {
    label: "HR", path: "/hr",
    sections: [{ label: "Angajați", path: paths.employees, access: ["employees"] }],
  },
  organization: {
    label: "Organizare", path: "/organizare",
    sections: [
      { label: "Proiecte", path: paths.projects, access: ["projects"] },
      { label: "Departamente", path: "/organizare/departamente", access: "admin" },
      { label: "Locații", path: "/organizare/locatii", access: "admin" },
      { label: "Gestiuni", path: "/organizare/gestiuni", access: "admin" },
    ],
  },
  admin: {
    label: "Admin", path: "/admin",
    sections: [
      { label: "Utilizatori", path: paths.users, access: "admin" },
      { label: "Permisiuni", path: paths.permissions, access: "admin" },
      { label: "Istoric", path: paths.history, access: "admin" },
    ],
  },
};

export const moduleIds = Object.keys(navigation) as ModuleId[];

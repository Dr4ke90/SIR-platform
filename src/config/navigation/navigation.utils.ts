import { can, type Access } from "@/features/permissions/policy";
import { navigation, moduleIds } from "./navigation.config";
import type { ModuleId, NavigationSection } from "./navigation.types";

export function canOpenSection(user: Access | null, section: NavigationSection) {
  if (section.access === "planned") return false;
  if (section.access === "admin") return user?.role === "admin";
  return section.access.some(resource => can(user, resource));
}

export function firstSection(user: Access | null, id: ModuleId) {
  return navigation[id].sections.find(section => canOpenSection(user, section));
}

// Căile necunoscute nu primesc implicit acces. Potrivim și paginile de detalii.
export function sectionFor(pathname: string) {
  return moduleIds.flatMap(id => navigation[id].sections).find(section =>
    pathname === section.path || pathname.startsWith(section.path + "/"));
}

import type { Resource } from "@/features/permissions/policy";

export type ModuleId = "inventory" | "procurement" | "movements" | "hr" | "organization" | "admin";

export interface NavigationSection {
  label: string;
  path: string;
  access: readonly Resource[] | "admin" | "planned";
}

export interface NavigationModule {
  label: string;
  path: string;
  sections: readonly NavigationSection[];
}

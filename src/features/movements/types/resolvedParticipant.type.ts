import type { EmployeeType } from "@/features/employees/types/employee.type";
import type { ProjectType } from "@/features/projects/types/project.type";
import type { Department } from "@/features/departments/types/department.type";
import type { Location } from "@/features/locations/types/location.type";
import type { Stockroom } from "@/features/stockrooms/types/stockroom.type";

// Informațiile angajatului necesare procesării unei mișcări.
export type ResolvedEmployee = Pick<
  EmployeeType,
  "id" | "name" | "position" | "projects" | "status"
>;

// Informațiile proiectului necesare procesării unei mișcări.
export type ResolvedProject = Pick<ProjectType, "id" | "name" | "status">;

// Informațiile departamentului necesare procesării unei mișcări.
export type ResolvedDepartment = Pick<Department, "id" | "name">;

// Informațiile locației necesare procesării unei mișcări.
export type ResolvedLocation = Pick<Location, "id" | "name">;

// Informațiile gestiunii și ale entităților asociate,
// necesare construirii procesului-verbal.
export type ResolvedStockroom = Pick<
  Stockroom,
  "id" | "name" | "managerId" | "departmentId" | "locationId"
> & {
  manager: Pick<ResolvedEmployee, "id" | "name" | "position">;
  department: ResolvedDepartment;
  location: ResolvedLocation;
};

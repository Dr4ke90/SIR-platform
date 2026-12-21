import type { MRT_ColumnDef } from "material-react-table";
import type { Stockroom } from "../../../../types/stockroom.type";

import { useDepartments } from "@/features/departments/client/hooks/useDepartments";
import { useLocations } from "@/features/locations/client/hooks/useLocations";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useUsers } from "@/features/users/client/hooks/useUsers";

export function useColumns(): MRT_ColumnDef<Stockroom>[] {
  const { data: departments } = useDepartments();
  const { data: locations } = useLocations();
  const { data: employees } = useEmployees();
  const { data: users } = useUsers();

  return [
    {
      accessorKey: "name",
      header: "Gestiune",
      enableEditing: true,
      size: 200,

      muiEditTextFieldProps: {
        required: true,
        placeholder: "Denumire gestiune",
      },
    },

    // Departamentul căruia îi aparține gestiunea.
    {
      accessorKey: "departmentId",
      header: "Departament",
      enableEditing: true,
      editVariant: "select",
      size: 180,

      editSelectOptions:
        departments?.map((department) => ({
          value: department.id,
          label: department.name,
        })) ?? [],

      muiEditTextFieldProps: {
        required: true,
      },

      Cell: ({ cell }) =>
        departments?.find(
          (department) => department.id === cell.getValue<string>(),
        )?.name ?? "—",
    },

    // Locația fizică a gestiunii.
    {
      accessorKey: "locationId",
      header: "Locație",
      enableEditing: true,
      editVariant: "select",
      size: 200,

      editSelectOptions:
        locations?.map((location) => ({
          value: location.id,
          label: location.name,
        })) ?? [],

      muiEditTextFieldProps: {
        required: true,
      },

      Cell: ({ cell }) =>
        locations?.find((location) => location.id === cell.getValue<string>())
          ?.name ?? "—",
    },

    // Gestionarul poate fi selectat doar la crearea gestiunii.
    {
      accessorKey: "managerId",
      header: "Gestionar",
      enableEditing: (row) => !row.original.id,
      editVariant: "select",
      size: 220,

      editSelectOptions:
        employees
          ?.filter(
            (employee) =>
              employee.id !== "E0000" &&
              employee.status?.toLowerCase() !== "inactiv",
          )
          .map((employee) => ({
            value: employee.id,
            label: employee.name,
          })) ?? [],

      muiEditTextFieldProps: {
        required: true,
      },

      Cell: ({ cell }) =>
        employees?.find((employee) => employee.id === cell.getValue<string>())
          ?.name ?? "—",
    },

    // Contul autorizat se modifică numai prin schimbarea gestionarului.
    {
      accessorKey: "accountId",
      header: "Cont autorizat",
      enableEditing: (row) => !row.original.id,
      editVariant: "select",
      size: 220,

      editSelectOptions:
        users
          ?.filter((user) => user.active !== false)
          .map((user) => ({
            value: user.id,
            label: user.name,
          })) ?? [],

      muiEditTextFieldProps: {
        required: true,
      },

      Cell: ({ cell }) =>
        users?.find((user) => user.id === cell.getValue<string>())?.name ?? "—",
    },
  ];
}

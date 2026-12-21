import { MRT_TableOptions } from "material-react-table";
import { useLegacyUpdateRow } from "@/shared/hooks/rows/useLegacyUpdateRow";
import { useCreateEmployee } from "@/features/employees/client/hooks/useCreateEmployee";
import { useCreateRow } from "@/shared/hooks/rows/useCreateRow";
import { EMPLOYEE_PREFIX } from "@/features/employees/constants/employeeConstants";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { EmployeeType } from "@/features/employees/types/employee.type";
import { useUpdateEmployee } from "@/features/employees/client/hooks/useUpdateEmployee";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import DetailsPanel from "@/shared/components/layout/DetailsPanel";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { employeeFactory } from "@/features/employees/factories/employeeFactory";
import { detailsEquipmentColumnsConfig } from "@/features/equipment/client/configs/columns/detailsPanel/detailsEquipColumnsConfig";

export const useMainEmployeesTableConfig = (): Partial<
  MRT_TableOptions<EmployeeType>
> => {
  const { data } = useEmployees();
  const nextId = docsIdGenerator(EMPLOYEE_PREFIX, data);
  const { mutateAsync: updateEmployee } = useUpdateEmployee();
  const { data: equipment } = useEquipment();
  const { mutate: postNewEmployee } = useCreateEmployee(nextId);
  const { user } = useUser();

  const updateRow = useLegacyUpdateRow<EmployeeType>(updateEmployee);

  const handleCreate = useCreateRow<Partial<EmployeeType>>({
    mutate: postNewEmployee,
    createEntity: (values) => employeeFactory(values, user?.name, nextId),
  });

  return {
    onEditingRowSave: updateRow,

    onCreatingRowSave: handleCreate,

    renderTopToolbarCustomActions: ({ table }) => (
      <TopToolbarActions table={table} />
    ),

    renderDetailPanel: ({ row }) => {
      const mappedEquipments = equipment?.filter(
        (e: any) => e.custodianId === row.original.id,
      );

      if (mappedEquipments?.length === 0) return null;

      return (
        <DetailsPanel
          items={mappedEquipments ?? []}
          columns={detailsEquipmentColumnsConfig}
          tableConfig={detailsTableConfig}
        />
      );
    },

    createDisplayMode: "row",
  };
};

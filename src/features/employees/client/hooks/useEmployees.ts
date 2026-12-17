import { usePermissions } from "@/features/permissions/client/usePermissions";
import { fetchEmployees } from "@/features/employees/client/api/fetchEmployees";
import { EmployeeType } from "@/features/employees/types/employee.type";
import { useQuery } from "@tanstack/react-query";

export const useEmployees = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<EmployeeType[]>({
    queryKey: ["employees"],
    enabled: allowed("employees"),
    queryFn: fetchEmployees,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};

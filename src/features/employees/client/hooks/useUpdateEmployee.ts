import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EmployeeType } from "@/features/employees/types/employee.type";
import { updateEmployee } from "@/features/employees/client/api/updateEmployee";

export const useUpdateEmployee = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<EmployeeType>;
    }) => updateEmployee(id, payload),

    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ["employees"] });

      const previous = queryClient.getQueryData<EmployeeType[]>(["employees"]);

      queryClient.setQueryData<EmployeeType[]>(["employees"], (old) =>
        old
          ? old.map((item) => (item.id === id ? { ...item, ...payload } : item))
          : [],
      );

      return { previous };
    },

    onError: (_err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["employees"], context.previous);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["employees"] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
};

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateEquipment } from "@/features/equipment/client/api/updateEquipment";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { changeLogQueryKey } from "@/features/logs/client/hooks/useChangeLogs";

export const useUpdateEquipment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<EquipmentType>;
    }) => updateEquipment(id, payload),

    onMutate: async ({ id, payload }) => {
      await queryClient.cancelQueries({ queryKey: ["equipmentIt"] });

      const previous = queryClient.getQueryData<EquipmentType[]>([
        "equipmentIt",
      ]);

      queryClient.setQueryData<EquipmentType[]>(["equipmentIt"], (old) =>
        old
          ? old.map((item) => (item.id === id ? { ...item, ...payload } : item))
          : [],
      );

      return { previous };
    },

    // Actualizăm istoricul echipamentului după salvarea cu succes.
    onSuccess: async (_data, { id }) => {
      await queryClient.invalidateQueries({
        queryKey: changeLogQueryKey("equipment", id),
      });
    },

    onError: (_err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["equipmentIt"], context.previous);
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["equipmentIt"] });
    },
  });
};

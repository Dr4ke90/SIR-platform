import { useMutation, useQueryClient } from "@tanstack/react-query";
import { postOneRequirementSheet } from "@/features/requirements/client/api/postOneRequirementSheet";
import { Requirement } from "@/features/requirements/types/requiment.type";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { REQUIRMENTS_PREFIX } from "@/features/requirements/constants/requirementConstants";
import { useRequirementData } from "@/features/requirements/client/hooks/useRequirementData";

export const usePostRequirement = () => {
  const queryClient = useQueryClient();
  const { data: requiments } = useRequirementData();
  const nextId = docsIdGenerator(REQUIRMENTS_PREFIX, requiments);

  return useMutation({
    mutationFn: postOneRequirementSheet,
    onMutate: async (newSheet) => {
      await queryClient.cancelQueries({ queryKey: ["requirements"] });

      const previous = queryClient.getQueryData<Requirement[]>([
        "requirements",
      ]);

      queryClient.setQueryData<Requirement[]>(["requirements"], (old) =>
        old
          ? [...old, { ...newSheet, id: nextId } as Requirement]
          : [{ ...newSheet, id: nextId } as Requirement],
      );

      return { previous };
    },
    onError: (_err, _newSheet, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["requirements"], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["requirements"] });
    },
  });
};

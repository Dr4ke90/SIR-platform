import { usePermissions } from "@/features/permissions/client/usePermissions";
import { getAllProjects } from "@/features/projects/client/api/getAllProjects";
import { ProjectType } from "@/features/projects/types/project.type";
import { useQuery } from "@tanstack/react-query";

export const useProjects = () => {
  const allowed = usePermissions();
  const { data, isLoading, isError } = useQuery<ProjectType[]>({
    queryKey: ["projects"],
    enabled: allowed("projects"),
    queryFn: getAllProjects,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};

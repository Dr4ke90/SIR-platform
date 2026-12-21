import { MRT_TableOptions } from "material-react-table";

import { useLegacyUpdateRow } from "@/shared/hooks/rows/useLegacyUpdateRow";
import { useUpdateProject } from "@/features/projects/client/hooks/useUpdateProject";
import { ProjectType } from "@/features/projects/types/project.type";
import { useCreateRow } from "@/shared/hooks/rows/useCreateRow";
import { projectFactory } from "@/features/projects/factories/projectFactory";
import { useCreateProject } from "@/features/projects/client/hooks/useCreateProject";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { PROJECT_PREFIX } from "@/features/projects/constants/projectsConstants";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import TopToolbarActions from "@/shared/components/layout/TopToolbarActions";
import DetailsPanel from "@/shared/components/layout/DetailsPanel";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { detailsTableConfig } from "@/shared/configs/tables/generalConfigs/detailsTableConfig";
import { detailsEquipmentColumnsConfig } from "@/features/equipment/client/configs/columns/detailsPanel/detailsEquipColumnsConfig";

export const useMainProjectsTableConfig = (): Partial<
  MRT_TableOptions<ProjectType>
> => {
  const { data } = useProjects();
  const nextId = docsIdGenerator(PROJECT_PREFIX, data);
  const { mutateAsync: updateProject } = useUpdateProject();
  const { mutate: postNewProject } = useCreateProject(nextId);
  const { user } = useUser();
  const updateRow = useLegacyUpdateRow<ProjectType>(updateProject);
  const { data: equipment } = useEquipment();

  const handleCreate = useCreateRow<Partial<ProjectType>>({
    mutate: postNewProject,
    createEntity: (values) => projectFactory(values, user?.id, nextId),
  });

  return {
    onEditingRowSave: updateRow,
    onCreatingRowSave: handleCreate,

    renderTopToolbarCustomActions: ({ table }) => (
      <TopToolbarActions table={table} />
    ),

    renderDetailPanel: ({ row }) => {
      const mappedEquipments = equipment?.filter(
        (e: any) => e.projectId === row.original.id,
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

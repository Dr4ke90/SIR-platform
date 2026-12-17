import { withAccess } from "@/features/permissions/server/withAccess";
import { MainProjectsTable } from "@/features/projects/client/components/tables/MainProjectsTable";
import { Box } from "@mui/material";

const Projects = () => {
  return (
    <Box>
      <MainProjectsTable />
    </Box>
  );
};

export default withAccess("projects", Projects);

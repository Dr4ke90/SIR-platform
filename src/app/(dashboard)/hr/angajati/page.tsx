import { withAccess } from "@/features/permissions/server/withAccess";
import { MainEmployeesTable } from "@/features/employees/client/components/tables/MainEmployeesTable";
import Modal from "@/shared/components/ui/Modal";
import { Box } from "@mui/material";

const EmployeesPage = () => {
  return (
    <Box>
      <Modal>
        <MainEmployeesTable />
      </Modal>
    </Box>
  );
};

export default withAccess("employees", EmployeesPage);

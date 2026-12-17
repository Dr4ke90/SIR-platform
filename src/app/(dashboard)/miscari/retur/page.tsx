import { ItemsListProvider } from "@/shared/contexts/ItemsListContext";
import { MainRetunSheetTable } from "@/features/returns/client/components/tables/MainReturnTable";
import Modal from "@/shared/components/ui/Modal";
import { Box } from "@mui/material";
import CreateHandoverSheetModal from "@/features/handovers/client/components/modals/CreateHandoverSheetModal";

const Return = () => {
  return (
    <Box>
      <Modal>
        <MainRetunSheetTable />
        <ItemsListProvider>
          <CreateHandoverSheetModal />
        </ItemsListProvider>
      </Modal>
    </Box>
  );
};

export default Return;

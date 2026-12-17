import { MainHandoverSheetsTable } from "@/features/handovers/client/components/tables/MainHandoverSheetTable";
import { Box } from "@mui/material";
import { ItemsListProvider } from "@/shared/contexts/ItemsListContext";
import CreateHandoverSheetModal from "@/features/handovers/client/components/modals/CreateHandoverSheetModal";

const Handover = () => {
  return (
    <Box>
      <MainHandoverSheetsTable />
      <ItemsListProvider>
        <CreateHandoverSheetModal />
      </ItemsListProvider>
    </Box>
  );
};

export default Handover;

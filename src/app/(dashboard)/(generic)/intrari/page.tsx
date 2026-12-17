import { ItemsListProvider } from "@/shared/contexts/ItemsListContext";
import Modal from "@/shared/components/ui/Modal";
import { Box } from "@mui/material";
import AddInvoiceModal from "@/features/entries/client/components/modals/CreateEntriesModal";
import { InvoiceFormProvider } from "@/features/entries/client/contexts/DocumentFormContext";
import { EquipmentFormProvider } from "@/features/equipment/client/contexts/EquipmentFormContext";
import { MainEntriesTable } from "@/features/entries/client/components/tables/MainEntriesTable";

const EntriesPage = () => {
  return (
    <Box>
      <Modal>
        <MainEntriesTable />
        <ItemsListProvider>
          <InvoiceFormProvider>
            <EquipmentFormProvider>
              <AddInvoiceModal />
            </EquipmentFormProvider>
          </InvoiceFormProvider>
        </ItemsListProvider>
      </Modal>
    </Box>
  );
};

export default EntriesPage;

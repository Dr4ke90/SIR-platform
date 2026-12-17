"use client";
import Modal, { useModal } from "@/shared/components/ui/Modal";
import { Box, Button } from "@mui/material";
import Table from "@/shared/components/ui/table/Table";
import { useModalTableColumsConfig } from "@/features/entries/client/configs/columns/modal/modalTableColumnsConfig";
import { useModalTableConfig } from "@/features/entries/client/configs/tables/entriesTable/modalTableConfig";
import { useItemsList } from "@/shared/contexts/ItemsListContext";
import { useFile } from "@/features/entries/client/contexts/FileContext";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { useDocumentFormContext } from "@/features/entries/client/contexts/DocumentFormContext";
import EntriesModalSidebar from "@/features/entries/client/components/layout/ModalEntriesSidebar";
import { checkEmptyItems } from "@/features/entries/utils/checkItemsLength";
import { checkEmptySeries } from "@/features/equipment/utils/checkSeriesByType";
import { useCreateEntry } from "@/features/entries/client/hooks/useCreateEntry";
import { useEntryFactory } from "@/features/entries/factories/entryFactory";
import { toast } from "react-toastify";
import ModalHeaderForm from "@/shared/components/forms/ModalHeaderForm";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { useAllEntries } from "@/features/entries/client/hooks/useAllEntries";
import { ENTRY_PREFIX } from "@/features/entries/constants/entriesConstants";
import { useEffect, useMemo } from "react";
import { FormProvider } from "react-hook-form";

const CreateEntriesModal = () => {
  const { items, clearItems } = useItemsList<EquipmentType>();
  const { data: entries } = useAllEntries();
  const { mutate: postEntry } = useCreateEntry();

  const { closeModal } = useModal();
  const { clearFileContext } = useFile();

  const nextId = useMemo(
    () => docsIdGenerator(ENTRY_PREFIX, entries),
    [entries],
  );

  const { methods: invoiceMethods } = useDocumentFormContext();

  useEffect(() => {
    invoiceMethods.setValue("id", nextId);
  }, [nextId]);

  const modalTableConfig = useModalTableConfig();
  const modalTableColumnsConfig = useModalTableColumsConfig();
  const generateFormData = useEntryFactory();

  const handleReset = () => {
    clearItems();
    clearFileContext();
  };

  const handleSubmit = async () => {
    if (checkEmptyItems(items)) return;

    if (checkEmptySeries(items)) return;

    const currentFormValues = invoiceMethods.getValues();
    const formData = generateFormData(currentFormValues);

    postEntry(formData, {
      onSuccess: () => {
        toast.success("Factura a fost adaugata cu succes!");
        handleReset();
        closeModal();
      },
      onError: (error: any) => {
        console.log(error);
        toast.error(error.message);
      },
    });
  };

  return (
    <FormProvider {...invoiceMethods}>
      <Modal.Content maxWidth="xl" name="create-entry-modal">
        <Modal.Header title="Adaugă o intrare nouă">
          <ModalHeaderForm />
        </Modal.Header>

        <Modal.Body className="flex flex-row gap-2">
          <Box className="w-[250px]">
            <EntriesModalSidebar />
          </Box>
          <Box className="flex-1">
            <Table
              columns={modalTableColumnsConfig}
              data={items}
              tableCustomOptions={modalTableConfig}
            />
          </Box>
        </Modal.Body>

        <Modal.Actions>
          <Button
            variant="outlined"
            color="primary"
            onClick={() => {
              handleReset();
              closeModal();
            }}
          >
            Anulează
          </Button>
          <Button variant="contained" color="success" onClick={handleSubmit}>
            Salvează
          </Button>
        </Modal.Actions>
      </Modal.Content>
    </FormProvider>
  );
};

export default CreateEntriesModal;

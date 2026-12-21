"use client";
import { toast } from "react-toastify";
import { isAxiosError } from "axios";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import { paths } from "@/config/navigation/navigation.config";
import { can } from "@/features/permissions/policy";
import Modal, { useModal } from "@/shared/components/ui/Modal";
import { useForm, FormProvider } from "react-hook-form";
import { Box, Button } from "@mui/material";
import Table from "@/shared/components/ui/table/Table";
import { handoverModalTableColumsConfig } from "@/features/handovers/client/configs/columns/modal/handoverModalColumnsConfig";
import { modalTableConfig } from "@/shared/configs/tables/generalConfigs/modalTableConfig";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import {
  HANDOVER_PREFIX,
  RETURN_PREFIX,
} from "@/features/handovers/constants/handoverConstants";
import { useEffect, useMemo } from "react";
import { useCreateReturnSheet } from "@/features/returns/client/hooks/useCreateReturnSheet";
import { useItemsList } from "@/shared/contexts/ItemsListContext";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";
import { mapReturnDataForDocx } from "@/features/returns/utils/mapReturnData";
import { generateDocx } from "@/infrastructure/documents/generateDocx";
import { useReturnSheets } from "@/features/returns/client/hooks/useReturnSheets";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { useUsers } from "@/features/users/client/hooks/useUsers";
import HandoverEquipmentForm from "@/features/equipment/client/components/forms/ReadOnlyEquipmentForm";
import HandoverRecipientForm from "@/features/handovers/client/components/forms/HandoverRecipientForm";
import HandoverModalHeaderForm from "@/shared/components/forms/ModalHeaderForm";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { HANDOVER_SHEET_INITIAL_STATE } from "@/features/handovers/client/states/handoverInitialState";
import { usePathname } from "next/navigation";
import { useHandoverSheets } from "@/features/handovers/client/hooks/useHandoverSheets";
import { useCreateHandoverSheet } from "@/features/handovers/client/hooks/useCreateHandoverSheet";

const CreateHandoverSheetModal = () => {
  const { items, clearItems } = useItemsList<EquipmentType>();
  const { data: returns } = useReturnSheets();
  const { data: handovers } = useHandoverSheets();
  const { data: projects } = useProjects();
  const { data: employees } = useEmployees();
  const { data: users } = useUsers();
  const { data: equipments } = useEquipment();
  const { mutate: postReturnSheet } = useCreateReturnSheet();
  const { mutate: postHandoverSheet } = useCreateHandoverSheet();
  const { closeModal } = useModal();
  const location = usePathname();
  const { user } = useUser();

  const prefix = useMemo(() => {
    switch (location) {
      case paths.handovers:
        return HANDOVER_PREFIX;
      case paths.returns:
        return RETURN_PREFIX;
      default:
        return "";
    }
  }, [location]);

  const data = useMemo(() => {
    switch (location) {
      case paths.handovers:
        return handovers;
      case paths.returns:
        return returns;
      default:
        return [];
    }
  }, [location, handovers, returns]);

  const nextId = useMemo(() => docsIdGenerator(prefix, data), [data, prefix]);

  const handoverFormMethods = useForm<HandoverSheet>({
    defaultValues: {
      ...HANDOVER_SHEET_INITIAL_STATE,
      date: new Date(),
      handoverPersonId: "",
    },
  });

  useEffect(() => {
    handoverFormMethods.setValue(
      "eqList",
      items.map((e) => e.id),
    );
  }, [items, handoverFormMethods]);

  useEffect(() => {
    handoverFormMethods.setValue("id", nextId);
  }, [nextId, handoverFormMethods]);

  const handleReset = () => {
    handoverFormMethods.reset();
    clearItems();
  };

  const apiUrl = useMemo(
    () =>
      location === paths.handovers
        ? process.env.NEXT_PUBLIC_API_FILES_HANDOVER!
        : process.env.NEXT_PUBLIC_API_FILES_RETURN!,
    [location],
  );

  const postMutateFn = useMemo(() => {
    switch (location) {
      case paths.handovers:
        return postHandoverSheet;
      case paths.returns:
        return postReturnSheet;
      default:
        return () => {};
    }
  }, [location, postHandoverSheet, postReturnSheet]);

  const {data: stockrooms} = useStockrooms();
  const onSubmit = (data: HandoverSheet) => {
    data.defects = data.defects?.filter(id=>data.eqList.includes(id));
    const room = stockrooms?.find(x => x.authorized && x.id === data.stockroomId);
    if (!room) return toast.error("Selectează o gestiune autorizată.");
    if (location === paths.returns) data.recipientPersonId = room.managerId;
    else data.handoverPersonId = room.managerId;
    if (data.eqList.length === 0) return toast.error("Adaugă cel puțin un articol.");

    postMutateFn(data, {
      onSuccess: (saved) => {
        if (can(user, location === paths.handovers ? "handovers" : "returns", "export")) {
          // Folosim semnatarii confirmați de server.
          const mappedData = mapReturnDataForDocx(
            saved, users ?? [], employees ?? [], projects ?? [], equipments ?? [],
          );

          generateDocx(apiUrl, mappedData);
        }
        closeModal();
        handleReset();
      },
      onError: (error) => {
        toast.error((isAxiosError(error) && error.response?.data?.error) || "Verifică datele mișcării.");
      },
    });
  };

  const modalTitle = useMemo(() => {
    switch (location) {
      case paths.handovers:
        return "Creaza fisa de predare";
      case paths.returns:
        return "Creaza fisa de retur";
      default:
        return "";
    }
  }, [location]);

  return (
    <FormProvider {...handoverFormMethods}>
      <Modal.Content maxWidth="lg" name="create-handover-sheet">
        <Modal.Header title={modalTitle}>
          <HandoverModalHeaderForm />
        </Modal.Header>

        <Modal.Body className="flex flex-row gap-2">
          <Box className="min-w-[250px]">
            <HandoverRecipientForm />
            <hr />
            <HandoverEquipmentForm />
          </Box>
          <Box>
            <Table
              columns={handoverModalTableColumsConfig}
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
              closeModal();
              handleReset();
            }}
          >
            Anulează
          </Button>
          <Button
            variant="contained"
            color="success"
            onClick={handoverFormMethods.handleSubmit(onSubmit)}
          >
            Salvează
          </Button>
        </Modal.Actions>
      </Modal.Content>
    </FormProvider>
  );
};

export default CreateHandoverSheetModal;

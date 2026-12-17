"use client";
import { can } from "@/features/permissions/policy";
import Modal, { useModal } from "@/shared/components/ui/Modal";
import ModalResourcesForm from "@/features/requirements/client/components/forms/ResourcesForm";
import Table from "@/shared/components/ui/table/Table";
import { useItemsList } from "@/shared/contexts/ItemsListContext";
import { useRequirementData } from "@/features/requirements/client/hooks/useRequirementData";
import { usePostRequirement } from "@/features/requirements/client/hooks/usePostRequirmentSheet";
import {
  REQUIREMENT_STATUS_OPTIONS,
  REQUIRMENTS_PREFIX,
} from "@/features/requirements/constants/requirementConstants";
import { useForm, FormProvider } from "react-hook-form";
import { Requirement } from "@/features/requirements/types/requiment.type";
import { useEffect, useMemo } from "react";
import { ResourceType } from "@/features/requirements/types/resource.type";
import { Box, Button } from "@mui/material";
import ReadOnlyInput from "@/shared/components/ui/ReadOnlyInput";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";
import { REQUIREMENT_SHEET_INITIAL_STATE } from "@/features/requirements/client/states/requirementInitialState";
import { RESOURCES_INITIAL_STATE } from "@/features/requirements/client/states/resourcesInitialState";
import { generateDocx } from "@/infrastructure/documents/generateDocx";
import { mapRequirementDataForDocx } from "@/features/requirements/utils/mapRequirementData";
import { useProjects } from "@/features/projects/client/hooks/useProjects";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { useUsers } from "@/features/users/client/hooks/useUsers";
import { docsIdGenerator } from "@/shared/utils/docsIdGenerator";
import { modalTableConfig } from "@/shared/configs/tables/generalConfigs/modalTableConfig";
import ModalHeaderForm from "@/shared/components/forms/ModalHeaderForm";
import { requirementModalColumnsConfig } from "@/features/requirements/client/configs/columns/modal/requirementColumnsConfig";

const CreateRequirementModal = () => {
  const { items, clearItems } = useItemsList<ResourceType>();
  const { data: requirments } = useRequirementData();
  const { data: users = [] } = useUsers();
  const { data: projects = [] } = useProjects();
  const { mutate: postOneRequirementSheet } = usePostRequirement();

  const { closeModal } = useModal();

  const nextId = docsIdGenerator(REQUIRMENTS_PREFIX, requirments);
  const { user } = useUser();

  const calculatedTotal = useMemo(() => {
    return items.reduce((acc, item) => acc + (item.totalPrice || 0), 0);
  }, [items]);

  const mainMethods = useForm<Requirement>({
    defaultValues: {
      ...REQUIREMENT_SHEET_INITIAL_STATE,
      id: nextId,
      date: new Date(),
      createdBy: user?.id!,
      createdAt: new Date(),
      status: REQUIREMENT_STATUS_OPTIONS[0],
    },
  });

  const resourceMethods = useForm<ResourceType>({
    defaultValues: { ...RESOURCES_INITIAL_STATE, um: "BUC", currency: "RON" },
  });

  useEffect(() => {
    mainMethods.setValue("items", items);
    mainMethods.setValue("totalCollectedPrice", calculatedTotal);
  }, [items, calculatedTotal, mainMethods]);

  useEffect(() => {
    if (requirments) {
      mainMethods.setValue("id", nextId);
    }
  }, [nextId, requirments, mainMethods]);

  const handleReset = () => {
    mainMethods.reset();
    clearItems();
  };

  const onSubmit = (data: Requirement) => {
    if (data.items.length === 0) return;

    const mappedData = mapRequirementDataForDocx(data, users, projects);

    postOneRequirementSheet(data, {
      onSuccess: () => {
        if (can(user, "requirements", "export")) generateDocx(
          process.env.NEXT_PUBLIC_API_FILES_REQUIREMENT!,
          mappedData,
        );
        closeModal();
        handleReset();
      },
      onError: (error) => {
        console.log(error);
      },
    });
  };

  return (
    <Modal.Content maxWidth="lg" name="create-requirement">
      <Modal.Header title="Creaza fisa nou Necesar">
        <FormProvider {...mainMethods}>
          <ModalHeaderForm />
        </FormProvider>
      </Modal.Header>

      <Modal.Body>
        <ControlledTextField
          control={resourceMethods.control}
          name="item"
          label="Denumire resursa"
          requiredText="Numele resursei este obligatoriu"
        />
        <Box className="flex flex-row gap-2">
          <FormProvider {...resourceMethods}>
            <ModalResourcesForm />
          </FormProvider>

          <Box className="flex-1 flex flex-col items-center">
            <Table
              columns={requirementModalColumnsConfig()}
              data={items}
              tableCustomOptions={modalTableConfig}
            />
            <ReadOnlyInput value={calculatedTotal} />
          </Box>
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
          onClick={mainMethods.handleSubmit(onSubmit)}
        >
          Salvează
        </Button>
      </Modal.Actions>
    </Modal.Content>
  );
};

export default CreateRequirementModal;

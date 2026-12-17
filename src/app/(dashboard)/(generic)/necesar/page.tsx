"use client";

import Modal from "@/shared/components/ui/Modal";
import CreateRequirementModal from "@/features/requirements/client/components/modals/CreateRqSheetModal";
import { MainRequirementTable } from "@/features/requirements/client/components/tables/MainRequirmentTable";

const RequirementPage = () => {
  return (
    <Modal>
      <MainRequirementTable />

      <CreateRequirementModal />
    </Modal>
  );
};

export default RequirementPage;

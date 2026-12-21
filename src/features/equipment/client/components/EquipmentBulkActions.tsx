"use client";

import { MRT_TableInstance } from "material-react-table";
import BulkActions from "@/shared/components/layout/BulkActions";
import { equipmentBulkActionsConfig } from "../configs/actions/equipmentBulkActionsConfig";
import { useState } from "react";
import AssignStockroomModal from "./modals/AssignStockroomModal";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";

interface EquipmentBulkActionsProps {
  table: MRT_TableInstance<EquipmentType>;
}

const EquipmentBulkActions = ({
  table,
}: Readonly<EquipmentBulkActionsProps>) => {
  "use no memo";

  const { user } = useUser();

  const [assignStockroomIds, setAssignStockroomIds] = useState<string[]>([]);

  const selectedEquipment = table
    .getFilteredSelectedRowModel()
    .rows.map((row) => row.original);

  const selectedCount = selectedEquipment.length;

  const allUnclassified = selectedEquipment.every(
    (item) => stockLabel(item) === "Neclasificat",
  );

  // Verificăm dreptul de editare pentru fiecare categorie selectată.
  const canEditAll = selectedEquipment.every((item) =>
    can(user, device(item), "edit"),
  );

  // Stabilim acțiunile permise pentru selecția curentă.
  const actions = equipmentBulkActionsConfig({
    canAssignStockroom: allUnclassified && canEditAll && user?.role === "admin",

    canChangeStatus: canEditAll && !allUnclassified,

    onAssignStockroom: () => {
      setAssignStockroomIds(selectedEquipment.map((item) => item.id));
    },

    onChangeStatus: () => {
      // Deschidem modalul de schimbare a statusului.
    },
  });

  return (
    <>
      <BulkActions selectedCount={selectedCount} actions={actions} />

      {/* Modalul pentru preluarea echipamentelor în gestiune */}
      {assignStockroomIds.length > 0 && (
        <AssignStockroomModal
          open
          equipmentIds={assignStockroomIds}
          onClose={() => setAssignStockroomIds([])}
          onConfirm={async () => {
            // Temporar, salvarea este indisponibilă până implementăm API-ul.
            throw new Error("Operațiunea nu este încă implementată.");
          }}
        />
      )}
    </>
  );
};

export default EquipmentBulkActions;

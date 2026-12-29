"use client";

import BulkActions from "@/shared/components/layout/BulkActions";
import { equipmentBulkActionsConfig } from "../configs/actions/equipmentBulkActionsConfig";
import { useState } from "react";
import AssignStockroomModal from "./modals/AssignStockroomModal";
import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";
import SetAssignmentModeModal from "./modals/SetAssignmentModeModal";
import { Alert, Snackbar } from "@mui/material";
import { canSetBulkAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";
import { useAssignStockroom } from "@/features/equipment/client/hooks/useAssignStockroom";
import type { EquipmentSelectionItem } from "@/features/equipment/types/equipmentSelection.type";
import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

interface EquipmentBulkActionsProps {
  selectedEquipment: readonly EquipmentSelectionItem[];
  selectedCount: number;
  isSelectionComplete: boolean;
  deselectRows: (ids: readonly string[]) => void;
}

const EquipmentBulkActions = ({
  selectedEquipment,
  selectedCount,
  isSelectionComplete,
  deselectRows,
}: Readonly<EquipmentBulkActionsProps>) => {
  "use no memo";

  const { user } = useUser();

  // Gestionăm operațiunea de preluare multiplă în gestiune.
  const assignStockroom = useAssignStockroom();

  const [assignStockroomIds, setAssignStockroomIds] = useState<string[]>([]);

  // Memorăm echipamentele selectate la deschiderea modalului.
  const [assignmentModeIds, setAssignmentModeIds] = useState<string[]>([]);

  // Memorăm mesajul de succes al ultimei operațiuni în masă.
  const [successMessage, setSuccessMessage] = useState("");

  // Permitem operațiunile exclusiv pentru selecții complete.
  const hasValidSelection = selectedCount > 0 && isSelectionComplete;

  // Verificăm dacă toate echipamentele sunt neclasificate.
  const allUnclassified =
    hasValidSelection &&
    selectedEquipment.every((item) => stockLabel(item) === "Neclasificat");

  // Verificăm drepturile de editare pentru întreaga selecție.
  const canEditAll =
    hasValidSelection &&
    selectedEquipment.every((item) => can(user, device(item), "edit"));

  // Verificăm eligibilitatea și limita operațiunii de preluare.
  const canAssignStockroom =
    user?.role === "admin" &&
    canEditAll &&
    allUnclassified &&
    selectedCount <= EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT;

  // Verificăm eligibilitatea și limita operațiunii de alocare.
  const canSetAssignmentMode =
    user?.role === "admin" &&
    canEditAll &&
    selectedCount <= EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE &&
    canSetBulkAssignmentMode(selectedEquipment);

  // Stabilim acțiunile permise pentru selecția curentă.
  const actions = equipmentBulkActionsConfig({
    canAssignStockroom,

    canSetAssignmentMode,

    canChangeStatus: canEditAll && !allUnclassified,

    // Deschidem modalul de preluare în gestiune.
    onAssignStockroom: () => {
      setAssignStockroomIds(selectedEquipment.map((item) => item.id));
    },

    // Deschidem modalul pentru stabilirea modului de alocare.
    onSetAssignmentMode: () => {
      setAssignmentModeIds(selectedEquipment.map((item) => item.id));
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
          onConfirm={async (payload) => {
            // Transmitem întregul lot către server.
            const result = await assignStockroom.mutateAsync(payload);

            // Verificăm rezultatul operațiunii înainte de
            // afișarea notificării de succes.
            if (
              !result.success ||
              result.updatedCount !== payload.equipmentIds.length
            ) {
              throw new Error(
                "Rezultatul operațiunii este incomplet. Verifică inventarul înainte de a reîncerca.",
              );
            }

            // Eliminăm din selecția globală echipamentele procesate cu succes.
            deselectRows(payload.equipmentIds);

            // Afișăm numărul real al echipamentelor preluate.
            setSuccessMessage(
              result.updatedCount === 1
                ? "Echipamentul a fost preluat în gestiune."
                : `${result.updatedCount} echipamente au fost preluate în gestiune.`,
            );
          }}
        />
      )}

      {/* Modalul pentru stabilirea modului de alocare */}
      {assignmentModeIds.length > 0 && (
        <SetAssignmentModeModal
          open
          equipmentIds={assignmentModeIds}
          onClose={() => setAssignmentModeIds([])}
          onSuccess={({ updatedCount }) => {
            // Eliminăm din selecția globală echipamentele procesate cu succes.
            deselectRows(assignmentModeIds);

            // Afișăm numărul real de echipamente actualizate.
            setSuccessMessage(
              updatedCount === 1
                ? "Modul de alocare a fost stabilit pentru un echipament."
                : `Modul de alocare a fost stabilit pentru ${updatedCount} echipamente.`,
            );
          }}
        />
      )}

      <Snackbar
        open={Boolean(successMessage)}
        autoHideDuration={4500}
        anchorOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
        onClose={(_, reason) => {
          if (reason !== "clickaway") {
            setSuccessMessage("");
          }
        }}
      >
        <Alert
          severity="success"
          variant="filled"
          onClose={() => setSuccessMessage("")}
          sx={{ width: "100%" }}
        >
          {successMessage}
        </Alert>
      </Snackbar>
    </>
  );
};

export default EquipmentBulkActions;

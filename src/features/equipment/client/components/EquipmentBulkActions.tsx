"use client";

import { MRT_TableInstance } from "material-react-table";
import BulkActions from "@/shared/components/layout/BulkActions";
import { equipmentBulkActionsConfig } from "../configs/actions/equipmentBulkActionsConfig";
import { useState } from "react";
import AssignStockroomModal from "./modals/AssignStockroomModal";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";
import SetAssignmentModeModal from "./modals/SetAssignmentModeModal";
import { Alert, Snackbar } from "@mui/material";
import { canSetBulkAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";
import { useAssignStockroom } from "@/features/equipment/client/hooks/useAssignStockroom";

interface EquipmentBulkActionsProps {
  table: MRT_TableInstance<EquipmentListItem>;
}

const EquipmentBulkActions = ({
  table,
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

  // Clasificarea inițială este permisă exclusiv administratorilor,
  // pentru echipamente eligibile asupra cărora au drept de editare.
  const canSetAssignmentMode =
    user?.role === "admin" &&
    canEditAll &&
    canSetBulkAssignmentMode(selectedEquipment);

  // Stabilim acțiunile permise pentru selecția curentă.
  const actions = equipmentBulkActionsConfig({
    canAssignStockroom:
      selectedCount > 0 &&
      allUnclassified &&
      canEditAll &&
      user?.role === "admin",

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

            // Deselectăm exclusiv echipamentele procesate.
            table.setRowSelection((previous) => {
              const next = { ...previous };

              for (const id of payload.equipmentIds) {
                delete next[id];
              }

              return next;
            });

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
            // Deselectăm exclusiv echipamentele procesate.
            table.setRowSelection((previous) => {
              const next = { ...previous };

              for (const id of assignmentModeIds) {
                delete next[id];
              }

              return next;
            });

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

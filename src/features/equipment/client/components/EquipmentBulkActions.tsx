"use client";

import BulkActions from "@/shared/components/layout/BulkActions";
import { equipmentBulkActionsConfig } from "../configs/actions/equipmentBulkActionsConfig";
import { useMemo, useState } from "react";
import axios from "axios";

import { useResolveEquipmentSelection } from "@/features/equipment/client/hooks/useResolveEquipmentSelection";
import AssignStockroomModal from "./modals/AssignStockroomModal";
import { stockLabel } from "@/features/equipment/types/equipmentAssignment.type";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";
import SetAssignmentModeModal from "./modals/SetAssignmentModeModal";
import { Alert, Snackbar } from "@mui/material";
import { canSetBulkAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";
import { useAssignStockroom } from "@/features/equipment/client/hooks/useAssignStockroom";
import type {
  EquipmentSelection,
  EquipmentSelectionItem,
  ResolveEquipmentSelectionRequest,
} from "@/features/equipment/types/equipmentSelection.type";
import { EQUIPMENT_BULK_LIMITS } from "@/features/equipment/constants/equipmentBulk.constants";

interface EquipmentBulkActionsProps {
  selection: EquipmentSelection;
  selectedEquipment: readonly EquipmentSelectionItem[];
  selectedCount: number;
  isSelectionComplete: boolean;
  clearSelection: () => void;
  deselectRows: (ids: readonly string[]) => void;
}

const EquipmentBulkActions = ({
  selection,
  selectedEquipment,
  selectedCount,
  isSelectionComplete,
  clearSelection,
  deselectRows,
}: Readonly<EquipmentBulkActionsProps>) => {
  "use no memo";

  const { user } = useUser();

  // Determinăm dacă utilizatorul a selectat toate rezultatele.
  const isAllMatching = selection.mode === "allMatching";

  // Urmărim deschiderea meniului de acțiuni în masă.
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Construim cererea exclusiv pentru selecția globală.
  const selectionPayload =
    useMemo<ResolveEquipmentSelectionRequest | null>(() => {
      if (selection.mode !== "allMatching") {
        return null;
      }

      return {
        criteria: selection.filters,
        excludedIds: selection.excludedIds,
        expectedCount: selectedCount,
      };
    }, [selection, selectedCount]);

  // Rezolvăm selecția pe server doar la deschiderea meniului.
  const {
    resolvedSelection,
    isResolving,
    isResolveError,
    resolveError,
    isWithinLimit,
    maxResolvedItems,
  } = useResolveEquipmentSelection(selectionPayload, isMenuOpen);

  // Determinăm eventualele restricții ale selecției globale.
  const warningMessage = useMemo(() => {
    if (!isAllMatching || selectedCount === 0) {
      return null;
    }

    if (user?.role !== "admin") {
      return "Nu ai permisiunea de a efectua aceste operațiuni.";
    }

    if (selectedCount > maxResolvedItems) {
      return (
        `Ai selectat ${selectedCount.toLocaleString("ro-RO")} ` +
        `de echipamente. Limita este de ${maxResolvedItems} ` +
        "de echipamente. Restrânge selecția folosind filtrele."
      );
    }

    if (!isWithinLimit) {
      return "Selecția depășește limitele permise. Restrânge selecția.";
    }

    return null;
  }, [
    isAllMatching,
    selectedCount,
    maxResolvedItems,
    isWithinLimit,
    user?.role,
  ]);

  // Transformăm erorile serverului în mesaje pentru utilizator.
  const errorMessage = useMemo(() => {
    if (!isResolveError || !resolveError) {
      return null;
    }

    // Anularea unei cereri nu reprezintă o eroare pentru utilizator.
    if (axios.isCancel(resolveError)) {
      return null;
    }

    if (axios.isAxiosError<{ error?: string }>(resolveError)) {
      const status = resolveError.response?.status;
      const message = resolveError.response?.data?.error;

      if (status === 401) {
        return "Sesiunea a expirat. Autentifică-te din nou.";
      }

      if (status === 403) {
        return "Nu ai permisiunea de a efectua această operațiune.";
      }

      if (status === 409) {
        return "Selecția s-a modificat. Reîmprospătează inventarul.";
      }

      if (status === 400 && typeof message === "string") {
        return message;
      }

      if (!resolveError.response) {
        return "Serverul nu răspunde. Verifică conexiunea.";
      }
    }

    return "Verificarea selecției a eșuat. Încearcă din nou.";
  }, [isResolveError, resolveError]);

  // Gestionăm operațiunea de preluare multiplă în gestiune.
  const assignStockroom = useAssignStockroom();

  const [assignStockroomIds, setAssignStockroomIds] = useState<string[]>([]);

  // Memorăm echipamentele selectate la deschiderea modalului.
  const [assignmentModeIds, setAssignmentModeIds] = useState<string[]>([]);

  // Memorăm mesajul de succes al ultimei operațiuni în masă.
  const [successMessage, setSuccessMessage] = useState("");

  // Actualizăm selecția după finalizarea cu succes a operațiunii.
  const completeSelection = (equipmentIds: readonly string[]) => {
    // După o operațiune globală revenim la selecția explicită.
    if (isAllMatching) {
      clearSelection();
      return;
    }

    // Eliminăm exclusiv echipamentele procesate individual.
    deselectRows(equipmentIds);
  };

  // ============================================================
  // ELIGIBILITATEA SELECȚIEI EXPLICITE
  // ============================================================

  // Verificăm dacă avem toate informațiile selecției explicite.
  const hasValidSelection =
    !isAllMatching && selectedCount > 0 && isSelectionComplete;

  // Verificăm eligibilitatea pentru preluarea în gestiune.
  const allUnclassified =
    hasValidSelection &&
    selectedEquipment.every(
      (item) =>
        stockLabel(item) === "Neclasificat" &&
        !item.stockroomId &&
        (!item.custodianId || item.custodianId === "E0000"),
    );

  // Verificăm permisiunile individuale de editare.
  const canEditAll =
    hasValidSelection &&
    selectedEquipment.every((item) => can(user, device(item), "edit"));

  // ============================================================
  // ELIGIBILITATEA OPERAȚIUNILOR ÎN MASĂ
  // ============================================================

  // Pentru selecția globală utilizăm eligibilitatea
  // determinată de serviciul serverului.
  const canAssignStockroom = isAllMatching
    ? resolvedSelection?.eligibility.canAssignStockroom === true
    : user?.role === "admin" &&
      canEditAll &&
      allUnclassified &&
      selectedCount <= EQUIPMENT_BULK_LIMITS.MAX_STOCKROOM_ASSIGNMENT;

  const canSetAssignmentMode = isAllMatching
    ? resolvedSelection?.eligibility.canSetAssignmentMode === true
    : user?.role === "admin" &&
      canEditAll &&
      selectedCount <= EQUIPMENT_BULK_LIMITS.MAX_ASSIGNMENT_MODE &&
      canSetBulkAssignmentMode(selectedEquipment);

  // Determinăm identificatorii disponibili pentru deschiderea modalelor.
  const equipmentIds = useMemo(() => {
    if (isAllMatching) {
      return resolvedSelection?.equipmentIds ?? [];
    }

    return selectedEquipment.map((item) => item.id);
  }, [isAllMatching, resolvedSelection, selectedEquipment]);

  // Stabilim acțiunile permise pentru selecția curentă.
  const actions = equipmentBulkActionsConfig({
    canAssignStockroom,

    canSetAssignmentMode,

    // Operațiunea va fi activată după implementarea modalului.
    canChangeStatus: false,

    // Memorăm identificatorii confirmați înaintea deschiderii modalului.
    onAssignStockroom: () => {
      if (!canAssignStockroom || equipmentIds.length !== selectedCount) {
        return;
      }

      setAssignStockroomIds([...equipmentIds]);
    },

    // Păstrăm o copie independentă a lotului pentru alocare.
    onSetAssignmentMode: () => {
      if (!canSetAssignmentMode || equipmentIds.length !== selectedCount) {
        return;
      }

      setAssignmentModeIds([...equipmentIds]);
    },

    onChangeStatus: () => {
      // Vom implementa ulterior schimbarea multiplă a statusului.
    },
  });

  return (
    <>
      {/* Gestionăm acțiunile selecției explicite și globale */}
      <BulkActions
        selectedCount={selectedCount}
        actions={actions}
        onOpenChange={setIsMenuOpen}
        isLoading={isResolving}
        errorMessage={errorMessage}
        warningMessage={warningMessage}
      />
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

            completeSelection(payload.equipmentIds);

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
            completeSelection(assignmentModeIds);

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

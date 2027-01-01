"use client";

import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { can, device } from "@/features/permissions/policy";

import { useEquipment } from "@/features/equipment/client/hooks/useEquipment";

import { getEquipmentDocumentActions } from "@/features/equipment/utils/getEquipmentDocumentActions";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import type { MovementFormValues } from "@/features/movements/types/movementForm.type";

// Determinăm echipamentele disponibile pentru operațiunea curentă.
export function useAvailableMovementEquipment() {
  const { user } = useUser();

  const { control } = useFormContext<MovementFormValues>();

  const { data: equipment, isLoading, isError } = useEquipment();

  // Încărcăm gestiunile împreună cu drepturile
  // de administrare ale utilizatorului autentificat.
  const {
    data: stockrooms,
    isLoading: isLoadingStockrooms,
    isError: isStockroomsError,
  } = useStockrooms();

  // Indexăm gestiunile autorizate pentru verificări rapide.
  const authorizedStockroomIds = useMemo(
    () =>
      new Set(
        stockrooms
          ?.filter((stockroom) => stockroom.authorized)
          .map((stockroom) => stockroom.id) ?? [],
      ),
    [stockrooms],
  );

  // Urmărim tipul operațiunii.
  const movementType = useWatch({
    control,
    name: "type",
  });

  // Urmărim informațiile sursei.
  const source = useWatch({
    control,
    name: "source",
  });

  // Urmărim doar identificatorii echipamentelor deja adăugate.
  const selectedEquipmentIds = useWatch({
    control,
    name: "items",
    compute: (items) => items.map((item) => item.equipmentId),
  });

  // Indexăm identificatorii pentru verificarea rapidă a duplicatelor.
  const selectedIds = useMemo(
    () => new Set(selectedEquipmentIds),
    [selectedEquipmentIds],
  );

  // Filtrăm echipamentele în funcție de operațiunea selectată.
  const availableEquipment = useMemo(() => {
    if (!equipment || !movementType || !user) {
      return [];
    }

    return equipment.filter((item) => {
      // Excludem echipamentele deja introduse în document.
      if (selectedIds.has(item.id)) {
        return false;
      }

      // Verificăm permisiunile individuale pentru categoria
      // echipamentului, inclusiv telefoane și tablete.
      if (!can(user, device(item), "edit")) {
        return false;
      }

      // Reutilizăm regulile de eligibilitate din modulul Equipment.
      const allowedActions = getEquipmentDocumentActions(item);

      if (!allowedActions.includes(movementType)) {
        return false;
      }

      switch (movementType) {
        case "handover":
          return Boolean(
            item.stockroomId && authorizedStockroomIds.has(item.stockroomId),
          );

        // Transferul între gestiuni păstrează restricția
        // unei singure gestiuni sursă.
        case "stockroomTransfer":
          return Boolean(
            source.stockroomId && item.stockroomId === source.stockroomId,
          );

        // Echipamentele trebuie să aparțină angajatului
        // și proiectului selectat.
        case "return":
        case "employeeTransfer":
        case "projectTransfer":
        case "responsibilityTransfer":
          return Boolean(
            source.employeeId &&
            source.projectId &&
            item.custodianId === source.employeeId &&
            item.projectId === source.projectId,
          );

        // Verificăm suplimentar locația actuală.
        case "locationTransfer":
          return Boolean(
            source.employeeId &&
            source.projectId &&
            source.locationId &&
            item.custodianId === source.employeeId &&
            item.projectId === source.projectId &&
            item.locationId === source.locationId,
          );

        default:
          return false;
      }
    });
  }, [
    equipment,
    movementType,
    user,
    selectedIds,
    source,
    authorizedStockroomIds,
  ]);

  return {
    equipment,
    availableEquipment,

    // Predarea necesită încărcarea echipamentelor
    // și a gestiunilor autorizate.
    isLoading:
      isLoading || (movementType === "handover" && isLoadingStockrooms),

    isError: isError || (movementType === "handover" && isStockroomsError),
  };
}

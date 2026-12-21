"use client";

import { useCallback } from "react";

import ChangeLogTimeline from "@/features/logs/client/components/ChangeLogTimeline";

import { EQUIPMENT_FIELD_LABELS } from "@/features/equipment/constants/equipmentFieldLabels";

import { useEquipmentLogReferences } from "@/features/equipment/client/hooks/useEquipmentLogReferences";

import { formatEquipmentChangeLogValue } from "@/features/equipment/client/utils/formatEquipmentChangeLogValue";

interface EquipmentChangeLogsProps {
  equipmentId: string;
}

// Afișăm istoricul modificărilor unui echipament.
export default function EquipmentChangeLogs({
  equipmentId,
}: EquipmentChangeLogsProps) {
  // Încărcăm referințele necesare identificării entităților asociate.
  const references = useEquipmentLogReferences();

  // Formatăm valorile folosind regulile specifice echipamentelor.
  const formatValue = useCallback(
    (field: string, value: unknown): string =>
      formatEquipmentChangeLogValue(field, value, references),
    [references],
  );

  return (
    <ChangeLogTimeline
      entityType="equipment"
      entityId={equipmentId}
      fieldLabels={EQUIPMENT_FIELD_LABELS}
      formatValue={formatValue}
    />
  );
}

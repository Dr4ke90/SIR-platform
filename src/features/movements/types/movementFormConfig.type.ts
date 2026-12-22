import type { MovementPartyFormValues } from "@/features/movements/types/movementForm.type";

// Câmpurile disponibile pentru participanții la mișcare.
export type MovementPartyField = keyof MovementPartyFormValues;

// Modul de completare a unui câmp.
export type MovementFieldMode = "editable" | "readonly" | "hidden";

// Configurația individuală a unui câmp din formular.
export interface MovementFieldConfig {
  label: string;
  mode: MovementFieldMode;
  required: boolean;
}

// Configurația câmpurilor pentru sursă sau destinație.
export interface MovementPartyConfig {
  title: string;

  fields: Record<MovementPartyField, MovementFieldConfig>;
}

// Configurația tabelului de echipamente.
export interface MovementEquipmentTableConfig {
  showCondition: boolean;
  showReturnStatus: boolean;
  showDefectReason: boolean;
  showNotes: boolean;
}

// Configurația completă a formularului unei operațiuni.
export interface MovementFormConfig {
  source: MovementPartyConfig;
  destination: MovementPartyConfig;
  equipmentTable: MovementEquipmentTableConfig;
}

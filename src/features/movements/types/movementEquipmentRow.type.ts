import type { MovementItemFormValues } from "@/features/movements/types/movementForm.type";

import type { MovementItemSnapshot } from "@/features/movements/types/movementItem.type";

// Reprezentarea unui echipament în tabelul formularului
// de creare a procesului-verbal.
export interface MovementEquipmentRow
  extends
    MovementItemFormValues,
    Pick<
      MovementItemSnapshot,
      | "type"
      | "category"
      | "model"
      | "series"
      | "config"
      | "imei"
      | "simNo"
      | "simSn"
    > {
  // Identificatorul utilizat de Material React Table.
  id: string;
}

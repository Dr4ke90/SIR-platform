import type { StoredEquipment } from "@/features/equipment/types/equipment.type";

import type { Asset } from "@/features/equipment/utils/custodyRules";

// Informațiile echipamentului necesare operațiunilor
// de custodie și construirii documentelor de mișcare.
export type CustodyEquipment = Asset &
  Pick<
    StoredEquipment,
    | "type"
    | "category"
    | "model"
    | "series"
    | "config"
    | "imei"
    | "simNo"
    | "simSn"
  >;

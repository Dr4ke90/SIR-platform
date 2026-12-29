import axios from "axios";

import { EQUIPMENT_API } from "@/features/equipment/constants/equipmentApi.constants";

import type {
  ResolveEquipmentSelectionRequest,
  ResolveEquipmentSelectionResponse,
} from "@/features/equipment/types/equipmentSelection.type";

// Rezolvăm selecția globală și determinăm operațiunile
// disponibile pentru echipamentele selectate.
export async function resolveEquipmentSelection(
  payload: ResolveEquipmentSelectionRequest,
  signal?: AbortSignal,
): Promise<ResolveEquipmentSelectionResponse> {
  // Transmitem criteriile selecției către server.
  // Permitem anularea cererii dacă selecția se modifică.
  const { data } = await axios.post<ResolveEquipmentSelectionResponse>(
    EQUIPMENT_API.RESOLVE_SELECTION,
    payload,
    { signal },
  );

  // Verificăm consistența numărului de echipamente returnate.
  if (
    !data ||
    !Array.isArray(data.equipmentIds) ||
    !Number.isSafeInteger(data.selectedCount) ||
    data.selectedCount !== payload.expectedCount ||
    data.equipmentIds.length !== data.selectedCount
  ) {
    throw new Error(
      "Selecția primită este incompletă. Reîmprospătează inventarul.",
    );
  }

  // Verificăm identificatorii și prevenim duplicatele.
  const uniqueIds = new Set(data.equipmentIds);
  const excludedIds = new Set(payload.excludedIds);

  if (
    uniqueIds.size !== data.equipmentIds.length ||
    data.equipmentIds.some(
      (id) => typeof id !== "string" || !id.trim() || excludedIds.has(id),
    )
  ) {
    throw new Error("Selecția conține identificatori invalizi sau duplicați.");
  }

  // Verificăm existența informațiilor de eligibilitate.
  if (
    !data.eligibility ||
    typeof data.eligibility.canAssignStockroom !== "boolean" ||
    typeof data.eligibility.canSetAssignmentMode !== "boolean"
  ) {
    throw new Error(
      "Informațiile privind operațiunile disponibile sunt incomplete.",
    );
  }

  return data;
}

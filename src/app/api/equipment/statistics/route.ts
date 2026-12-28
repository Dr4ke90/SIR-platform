import { handleEquipmentQuery } from "@/features/equipment/server/handlers/handleEquipmentQuery";

import { readEquipmentStatistics } from "@/features/equipment/server/services/equipmentStatisticsService";

// GET /api/equipment/statistics
// Returnăm statisticile inventarului autorizat.
export async function GET() {
  return handleEquipmentQuery({
    execute: readEquipmentStatistics,

    errorMessage: "Statisticile inventarului nu au putut fi încărcate.",
  });
}

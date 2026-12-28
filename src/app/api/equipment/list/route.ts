import type { NextRequest } from "next/server";

import { handleEquipmentQuery } from "@/features/equipment/server/handlers/handleEquipmentQuery";

import { validateEquipmentQuery } from "@/features/equipment/server/validators/validateEquipmentQuery";

import { readEquipmentList } from "@/features/equipment/server/services/equipmentListService";

// GET /api/equipment/list
// Returnăm lista paginată, filtrată și sortată a inventarului.
export async function GET(request: NextRequest) {
  return handleEquipmentQuery({
    execute: async (user) => {
      // Validăm parametrii după verificarea autorizării.
      const query = validateEquipmentQuery(request.nextUrl.searchParams);

      return readEquipmentList(user, query);
    },

    errorMessage: "Lista echipamentelor nu a putut fi încărcată.",
  });
}

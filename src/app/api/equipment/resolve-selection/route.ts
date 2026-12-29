import { handleEquipmentQuery } from "@/features/equipment/server/handlers/handleEquipmentQuery";

import { resolveEquipmentSelection } from "@/features/equipment/server/services/equipmentSelectionService";

import { EquipmentQueryError } from "@/features/equipment/server/errors/EquipmentQueryError";

// Rezolvăm selecția globală a echipamentelor pentru
// determinarea operațiunilor în masă disponibile.
export async function POST(request: Request): Promise<Response> {
  return handleEquipmentQuery({
    // Utilizăm exclusiv utilizatorul autentificat pe server.
    execute: async (user) => {
      // Operațiunile disponibile momentan sunt rezervate
      // administratorilor aplicației.
      if (user.role !== "admin") {
        throw new EquipmentQueryError(
          "Nu ai permisiunea de a rezolva această selecție.",
          403,
        );
      }

      // Citim corpul cererii după verificarea accesului.
      let body: unknown;

      try {
        body = await request.json();
      } catch {
        throw new EquipmentQueryError(
          "Corpul cererii conține date JSON invalide.",
          400,
        );
      }

      // Serviciul validează criteriile, excluderile,
      // limitele și eligibilitatea echipamentelor.
      return resolveEquipmentSelection(user, body);
    },

    // Mesaj generic pentru erorile interne neprevăzute.
    errorMessage: "Rezolvarea selecției de echipamente a eșuat.",
  });
}

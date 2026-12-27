import { buildEquipmentStatusExpression } from "@/features/equipment/server/expressions/buildEquipmentStatusExpression";

// Construim expresia MongoDB pentru determinarea modului de alocare.
// Păstrăm compatibilitatea cu regulile utilizate în interfață
// și cu echipamentele istorice fără alocare explicită.
export function buildEquipmentAssignmentExpression() {
  // Reutilizăm expresia pentru determinarea statusului operațional.
  const statusExpression = buildEquipmentStatusExpression();

  // Verificăm dacă echipamentul are un responsabil real.
  const hasCustodian = {
    $not: [
      {
        $in: [{ $ifNull: ["$custodianId", null] }, [null, "", "E0000"]],
      },
    ],
  };

  // Verificăm dacă echipamentul se află în afara gestiunii.
  const hasNoStockroom = {
    $in: [{ $ifNull: ["$stockroomId", null] }, [null, ""]],
  };

  // Echipamentele atribuite și cele pierdute aflate
  // în custodia unui angajat păstrează informațiile de alocare.
  const hasEligibleStatus = {
    $in: [statusExpression, ["Atribuit", "Pierdut"]],
  };

  // Determinăm dacă echipamentul necesită un mod de alocare.
  const shouldShowAssignment = {
    $and: [hasCustodian, hasNoStockroom, hasEligibleStatus],
  };

  return {
    $cond: [
      // Verificăm existența unui mod de alocare valid.
      {
        $in: ["$assignmentMode", ["mobile", "fixed"]],
      },

      // Păstrăm modul de alocare salvat explicit.
      "$assignmentMode",

      // Determinăm valoarea pentru echipamentele
      // fără un mod de alocare explicit.
      {
        $cond: [shouldShowAssignment, "unspecified", "none"],
      },
    ],
  };
}

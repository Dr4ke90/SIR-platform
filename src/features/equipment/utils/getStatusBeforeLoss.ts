import type {
  Assignment,
  StockStatus,
} from "@/features/equipment/types/equipmentAssignment.type";

// Statusurile care pot fi restaurate după recuperarea
// unui echipament declarat pierdut.
type RecoverableStockStatus = Extract<
  StockStatus,
  "Disponibil" | "Atribuit" | "Defect" | "De casat"
>;

// Determinăm statusul anterior declarării pierderii
// folosind istoricul operațional al echipamentului.
export function getStatusBeforeLoss(
  item: Assignment,
): RecoverableStockStatus | null {
  // Recuperarea este permisă exclusiv echipamentelor pierdute.
  if (item.stockStatus !== "Pierdut") {
    return null;
  }

  const history = item.stockHistory;

  // Nu permitem recuperarea fără un istoric valid.
  if (!history?.length) {
    return null;
  }

  // Parcurgem istoricul de la cea mai recentă operațiune.
  for (let index = history.length - 1; index >= 0; index--) {
    const event = history[index];

    // O recuperare anterioară închide ciclul pierderii.
    if (event.action === "Recuperare echipament") {
      return null;
    }

    // Ignorăm evenimentele care nu modifică statusul.
    if (event.action !== "Declarare pierdere") {
      // Blocăm recuperarea dacă există o tranziție
      // ulterioară incompatibilă cu pierderea.
      if (event.from && event.to && event.from !== event.to) {
        return null;
      }

      continue;
    }

    // Verificăm rezultatul operațiunii de declarare a pierderii.
    if (event.to !== "Pierdut") {
      return null;
    }

    // Acceptăm exclusiv statusurile permise la recuperare.
    switch (event.from) {
      case "Disponibil":
      case "Atribuit":
      case "Defect":
      case "De casat":
        return event.from;

      default:
        return null;
    }
  }

  // Nu am identificat o declarare validă a pierderii.
  return null;
}

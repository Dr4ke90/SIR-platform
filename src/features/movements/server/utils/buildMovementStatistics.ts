import type {
  MovementStatistics,
  MovementStatisticsRow,
} from "@/features/movements/types/movementStatistics.type";

// Transformăm rezultatele agregării MongoDB
// în statisticile utilizate de interfață.
export function buildMovementStatistics(
  rows: readonly MovementStatisticsRow[],
): MovementStatistics {
  // Inițializăm toate valorile pentru a suporta
  // inclusiv o colecție fără documente.
  const statistics: MovementStatistics = {
    total: 0,
    handovers: 0,
    returns: 0,
    transfers: 0,
    responsibilityTransfers: 0,
  };

  for (const row of rows) {
    switch (row._id) {
      case "handover":
        statistics.handovers += row.total;
        break;

      case "return":
        statistics.returns += row.total;
        break;

      // Grupăm toate transferurile într-o singură categorie.
      case "employeeTransfer":
      case "stockroomTransfer":
      case "locationTransfer":
      case "projectTransfer":
        statistics.transfers += row.total;
        break;

      case "responsibilityTransfer":
        statistics.responsibilityTransfers += row.total;
        break;
    }
  }

  // Calculăm totalul documentelor din categoriile cunoscute.
  statistics.total =
    statistics.handovers +
    statistics.returns +
    statistics.transfers +
    statistics.responsibilityTransfers;

  return statistics;
}

import { Alert } from "@mui/material";

import { moduleIndex } from "@/features/dashboard/server/moduleLayout";
import CreateMovementModal from "@/features/movements/client/components/modals/CreateMovementModal";
import MainMovementTable from "@/features/movements/client/components/tables/MainMovementTable";

import { MOVEMENT_MOCK_DATA } from "@/features/movements/client/mocks/movementMockData";

// Păstrăm comportamentul existent în producție
// până la finalizarea modulului unificat.
const LegacyMovementsPage = moduleIndex("movements");

// Pagina principală a modulului Mișcări.
export default function MovementsPage() {
  if (process.env.NODE_ENV !== "development") {
    return <LegacyMovementsPage />;
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Avertizare temporară pentru datele demonstrative */}
      <Alert severity="info" variant="outlined">
        Mod de dezvoltare — date demonstrative.
      </Alert>

      {/* Tabelul unificat al proceselor-verbale */}
      <MainMovementTable data={MOVEMENT_MOCK_DATA} canCreate>
        <CreateMovementModal />
      </MainMovementTable>
    </div>
  );
}

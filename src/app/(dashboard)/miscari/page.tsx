import { Alert } from "@mui/material";

import { moduleIndex } from "@/features/dashboard/server/moduleLayout";

import CreateMovementModal from "@/features/movements/client/components/modals/CreateMovementModal";

import MainMovementTable from "@/features/movements/client/components/tables/MainMovementTable";

// Păstrăm implementarea precedentă în producție
// până la finalizarea modulului unificat.
const LegacyMovementsPage = moduleIndex("movements");

// Pagina principală a modulului Mișcări.
export default function MovementsPage() {
  if (process.env.NODE_ENV !== "development") {
    return <LegacyMovementsPage />;
  }

  return (
    <div className="flex min-w-0 flex-col gap-2">
      {/* Avertizare temporară până la migrarea documentelor */}
      <Alert severity="warning" variant="outlined">
        Modul în dezvoltare. Documentele istorice nu au fost încă migrate.
        Salvarea modifică inventarul real.
      </Alert>

      {/* Tabelul proceselor-verbale din baza de date */}
      <MainMovementTable>
        <CreateMovementModal />
      </MainMovementTable>
    </div>
  );
}

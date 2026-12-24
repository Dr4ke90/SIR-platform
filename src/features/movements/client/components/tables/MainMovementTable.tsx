"use client";

import { useMemo, type ReactNode } from "react";

import { useSearchParams } from "next/navigation";

import { filterMovements } from "@/features/movements/utils/movementFilters";

import Table from "@/shared/components/ui/table/Table";
import Modal from "@/shared/components/ui/Modal";

import { useMovementMainTableColumnsConfig } from "@/features/movements/client/configs/columns/movementMainColumns";

import { useMovementMainTableConfig } from "@/features/movements/client/configs/tables/movementMainTableConfig";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

interface MainMovementTableProps {
  data: MovementListItem[];
  canCreate?: boolean;
  children?: ReactNode;
}

// Tabelul principal al modulului Mișcări.
export const MainMovementTable = ({
  data,
  canCreate = false,
  children,
}: Readonly<MainMovementTableProps>) => {
  // Preluăm categoria selectată din navbar.
  const params = useSearchParams();

  const selectedCategory = params.get("categorie");

  // Recalculăm documentele afișate doar atunci când
  // se modifică datele sau categoria selectată.
  const filteredMovements = useMemo(
    () => filterMovements(data, selectedCategory),
    [data, selectedCategory],
  );
  // Configurăm coloanele proceselor-verbale.
  const columns = useMovementMainTableColumnsConfig();

  // Configurăm comportamentul și acțiunile tabelului.
  const tableConfig = useMovementMainTableConfig({
    canCreate,
  });

  return (
    <Modal>
      <Table<MovementListItem>
        columns={columns}
        data={filteredMovements}
        tableCustomOptions={tableConfig}
      />

      {/* Ferestrele asociate operațiunilor din tabel */}
      {children}
    </Modal>
  );
};

export default MainMovementTable;

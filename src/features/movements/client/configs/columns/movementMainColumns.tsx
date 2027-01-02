"use client";

import { useMemo } from "react";
import dayjs from "dayjs";

import type { MRT_ColumnDef } from "material-react-table";
import MovementStockroomsLabel from "@/features/movements/client/components/MovementStockroomsLabel";
import MovementTypeLabel, {
  getMovementTypeLabel,
} from "@/features/movements/client/components/MovementTypeLabel";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import type { MovementListItem } from "@/features/movements/types/movementListItem.type";

import type { MovementType } from "@/features/movements/types/movement.type";

// Construim opțiunile filtrului pentru tipurile de mișcări.
const movementTypeOptions = (Object.keys(MOVEMENT_TYPES) as MovementType[]).map(
  (type) => ({
    value: type,
    label: getMovementTypeLabel(type),
  }),
);

// Configurăm coloanele tabelului principal de procese-verbale.
export const useMovementMainTableColumnsConfig =
  (): MRT_ColumnDef<MovementListItem>[] => {
    return useMemo<MRT_ColumnDef<MovementListItem>[]>(
      () => [
        // Numărul procesului-verbal.
        {
          accessorKey: "id",
          header: "ID",
          size: 100,
          minSize: 85,
          enableEditing: false,
          enableSorting: true,
          enableColumnFilter: true,

          Cell: ({ cell }) => (
            <span className="font-medium">{cell.getValue<string>()}</span>
          ),
        },

        // Data emiterii procesului-verbal.
        {
          accessorKey: "date",
          header: "Data",
          size: 130,
          minSize: 110,
          enableEditing: false,
          enableSorting: true,
          enableColumnFilter: false,

          Cell: ({ cell }) => {
            const date = dayjs(cell.getValue<Date>());

            return (
              <span className="whitespace-nowrap">
                {date.isValid() ? date.format("DD.MM.YYYY") : "—"}
              </span>
            );
          },
        },

        // Tipul operațiunii.
        {
          accessorKey: "type",
          header: "Tip mișcare",
          size: 210,
          minSize: 180,
          enableEditing: false,
          enableSorting: false,
          enableClickToCopy: false,
          enableColumnFilter: true,
          filterVariant: "select",
          filterFn: "equals",
          filterSelectOptions: movementTypeOptions,

          Cell: ({ row }) => <MovementTypeLabel type={row.original.type} />,
        },

        // Gestiunile implicate în procesul-verbal.
        {
          accessorKey: "stockrooms",
          header: "Gestiune",
          size: 180,
          minSize: 140,
          enableEditing: false,
          enableSorting: false,
          enableColumnFilter: false,
          enableClickToCopy: false,

          Cell: ({ row }) => (
            <MovementStockroomsLabel stockrooms={row.original.stockrooms} />
          ),
        },

        // Participantul sau amplasamentul de origine.
        {
          accessorKey: "sourceName",
          header: "Sursă",
          size: 230,
          minSize: 150,
          enableEditing: false,
          enableSorting: false,
          enableColumnFilter: false,

          Cell: ({ cell }) => (
            <span className="whitespace-nowrap">
              {cell.getValue<string>() || "—"}
            </span>
          ),
        },

        // Participantul sau amplasamentul de destinație.
        {
          accessorKey: "destinationName",
          header: "Destinație",
          size: 230,
          minSize: 150,
          enableEditing: false,
          enableSorting: false,
          enableColumnFilter: false,

          Cell: ({ cell }) => (
            <span className="whitespace-nowrap">
              {cell.getValue<string>() || "—"}
            </span>
          ),
        },

        // Numărul echipamentelor incluse în document.
        {
          accessorKey: "itemCount",
          header: "Echipamente",
          size: 120,
          minSize: 110,
          enableEditing: false,
          enableSorting: false,
          enableColumnFilter: false,

          muiTableHeadCellProps: {
            align: "center",
          },

          muiTableBodyCellProps: {
            align: "center",
          },

          Cell: ({ cell }) => (
            <span className="font-medium">{cell.getValue<number>()}</span>
          ),
        },

        // Utilizatorul care a creat procesul-verbal.
        {
          accessorKey: "createdByName",
          header: "Creator",
          size: 180,
          minSize: 140,
          enableEditing: false,
          enableSorting: false,
          enableColumnFilter: false,

          Cell: ({ cell }) => (
            <span className="whitespace-nowrap">
              {cell.getValue<string>() || "—"}
            </span>
          ),
        },
      ],
      [],
    );
  };

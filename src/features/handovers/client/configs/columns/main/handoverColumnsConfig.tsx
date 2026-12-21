"use client";
import { paths } from "@/config/navigation/navigation.config";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import dayjs from "dayjs";
import { MRT_ColumnDef } from "material-react-table";
import { RETURN_PREFIX } from "@/features/handovers/constants/handoverConstants";
import { Typography } from "@mui/material";
import { ActionableCell } from "@/shared/components/ui/ActionableCell";

export const useHandoversMainColumnsConfig =
  (): MRT_ColumnDef<HandoverSheet>[] => {
    // Panourile de detalii pot combina documente de predare și de retur.
    const isReturn = (id: string) => id.startsWith(RETURN_PREFIX);

    return [
      {
        accessorKey: "id",
        header: "ID",
        size: 100,
        enableEditing: false,
        Cell: ({ cell }) => (
          <ActionableCell
            value={cell.getValue<string>()}
            targetId={cell.getValue<string>()}
            fontSize="14px"
            basePath={isReturn(cell.getValue<string>()) ? paths.returns : paths.handovers}
          />
        ),
      },
      {
        accessorKey: "date",
        header: "Date",
        enableEditing: false,
        size: 200,

        sortingFn: (rowA, rowB, columnId) => {
          const dateA = dayjs(rowA.getValue(columnId)).valueOf();
          const dateB = dayjs(rowB.getValue(columnId)).valueOf();

          return dateA - dateB;
        },

        Cell: ({ cell }) => (
          <Typography sx={{ color: "#007bff", fontSize: "15px" }}>
            {dayjs(cell.getValue<Date>()).format("DD / MM / YYYY")}
          </Typography>
        ),
      },
      {
        accessorKey: "handoverPersonName",
        header: "Predător",
        enableEditing: false,
        size: 300,
        Cell: ({ cell, row }) => (
          <ActionableCell
            value={cell.getValue<string>()}
            targetId={row.original.handoverPersonId}
            fontSize="14px"
            basePath={isReturn(row.original.id) || row.original.stockroomId ? paths.employees : paths.users}
          />
        ),
      },
      {
        accessorKey: "recipientPersonName",
        header: "Primitor",
        enableEditing: false,
        size: 300,
        Cell: ({ cell, row }) => (
          <ActionableCell
            value={cell.getValue<string>()}
            targetId={row.original.recipientPersonId}
            fontSize="14px"
            basePath={paths.employees}
          />
        ),
      },
      {
        accessorKey: "projectName",
        header: "Proiect",
        enableEditing: false,
        size: 300,
        Cell: ({ cell, row }) => (
          <ActionableCell
            value={cell.getValue<string>()}
            targetId={row.original.projectId}
            fontSize="14px"
            basePath={paths.projects}
          />
        ),
      },
      {
        accessorKey: "department",
        header: "Departament",
        enableEditing: false,
        size: 200,
      },
      {
        accessorKey: "eqNo",
        header: "Nr. Echipamente",
        enableEditing: false,
        size: 50,
        Cell: ({ cell }) => {
          return (
            <Typography sx={{ color: "#007bff", fontSize: "15px" }}>
              {cell.getValue<string>() ?? "-"}
            </Typography>
          );
        },
      },
    ];
  };

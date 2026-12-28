"use client";
import StockStatusMenu from "@/features/equipment/client/components/StockStatusMenu";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import { usePermissions } from "@/features/permissions/client/usePermissions";
import { device } from "@/features/permissions/policy";
import { paths } from "@/config/navigation/navigation.config";
import { useMemo } from "react";
import { MRT_ColumnDef } from "material-react-table";
import type { EquipmentListItem } from "@/features/equipment/types/equipmentListItem.type";
import {
  stockLabel,
  statuses,
} from "@/features/equipment/types/equipmentAssignment.type";
import { ActionableCell } from "@/shared/components/ui/ActionableCell";
import AssignmentModeLabel, {
  getAssignmentModeLabel,
} from "@/features/equipment/client/components/AssignmentModeLabel";

import { shouldShowAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";

export const useItEquipmentMainTableColumnsConfig =
  (): MRT_ColumnDef<EquipmentListItem>[] => {
    const { data: rooms } = useStockrooms();
    const allowed = usePermissions();
    return useMemo(
      () => [
        {
          accessorKey: "id",
          header: "ID",
          size: 70,
          enableEditing: false,
          Cell: ({ cell }) => (
            <ActionableCell
              value={cell.getValue<string>()}
              targetId={cell.getValue<string>()}
              fontSize="14px"
              basePath={paths.equipment}
            />
          ),
        },
        {
          accessorKey: "type",
          header: "Tip",
          enableEditing: false,
          enableClickToCopy: false,
          size: 120,
        },
        {
          accessorKey: "model",
          header: "Model",
          enableEditing: true,
        },
        {
          accessorKey: "series",
          header: "Serie",
          enableEditing: true,
          size: 120,
        },
        {
          id: "stockStatus",
          accessorFn: stockLabel,
          header: "Status",

          // Permitem selectarea exclusivă a statusurilor acceptate.
          enableColumnFilter: true,
          filterVariant: "select",
          filterFn: "equals",
          filterSelectOptions: [...statuses, "Neclasificat"],
          enableEditing: false,
          size: 155,
          enableClickToCopy: false,
          Cell: ({ row }) => (
            <StockStatusMenu
              key={row.original.id}
              item={row.original}
              rooms={rooms}
              editable={allowed(device(row.original), "edit")}
            />
          ),
        },
        {
          accessorKey: "custodianName",
          header: "Responsabil",
          enableEditing: false,
          Cell: ({ row, cell }) => (
            <ActionableCell
              value={cell.getValue<string>()}
              targetId={row.original.custodianId}
              basePath={paths.employees}
            />
          ),
        },
        {
          id: "assignmentMode",
          header: "Alocare",
          accessorFn: (row) =>
            getAssignmentModeLabel(
              row.assignmentMode,
              shouldShowAssignmentMode(row),
            ),
          size: 145,
          minSize: 120,
          enableEditing: false,
          enableClickToCopy: false,
          enableSorting: true,
          enableColumnFilter: true,
          filterVariant: "select",
          filterFn: "equals",
          // Afișăm denumirile în română și transmitem valorile API-ului.
          filterSelectOptions: [
            { label: "Mobilă", value: "mobile" },
            { label: "Fixă", value: "fixed" },
            { label: "Nespecificată", value: "unspecified" },
            { label: "Fără alocare", value: "none" },
          ],
          Cell: ({ row }) => (
            <AssignmentModeLabel
              mode={row.original.assignmentMode}
              assigned={shouldShowAssignmentMode(row.original)}
            />
          ),
        },
        {
          accessorKey: "projectName",
          header: "Proiect",
          enableEditing: false,
          Cell: ({ row, cell }) => (
            <ActionableCell
              value={cell.getValue<string>()}
              targetId={row.original.projectId}
              basePath={paths.projects}
            />
          ),
        },
        {
          accessorKey: "stockroomName",
          header: "Gestiune",
          enableEditing: false,
        },

        {
          accessorKey: "ownerDepartmentName",
          header: "Departament proprietar",
          enableEditing: false,
        },
        {
          accessorKey: "departmentName",
          header: "Departament",
          enableEditing: false,
        },
        {
          accessorKey: "locationName",
          header: "Locație",
          enableEditing: false,
        },
      ],
      [rooms, allowed],
    );
  };

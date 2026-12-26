"use client";

import { Box, Typography } from "@mui/material";

import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";

import DetailItem from "@/shared/components/ui/DetailItem";

import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import { useEmployees } from "@/features/employees/client/hooks/useEmployees";
import { usePermissions } from "@/features/permissions/client/usePermissions";
import AssignmentModeLabel from "@/features/equipment/client/components/AssignmentModeLabel";

import { shouldShowAssignmentMode } from "@/features/equipment/utils/assignmentModeRules";
import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

interface EquipmentAllocationProps {
  equipment: EnrichedEquipmentType;
}

// Uniformizăm valorile lipsă primite din API.
function displayValue(value?: string | null): string {
  if (!value?.trim() || value === "-" || value === "—") {
    return "—";
  }

  return value;
}

// Afișăm informațiile despre custodia și gestiunea echipamentului.
export default function EquipmentAllocation({
  equipment,
}: EquipmentAllocationProps) {
  const allowed = usePermissions();

  const { data: stockrooms } = useStockrooms();
  const { data: employees } = useEmployees();

  // Identificăm existența unui responsabil real.
  // Excludem referința utilizată anterior pentru rezervă.
  const hasCustodian = Boolean(
    equipment.custodianId && equipment.custodianId !== "E0000",
  );

  // Păstrăm vizibil modul de alocare inclusiv după declararea pierderii.
  const showAssignmentMode = shouldShowAssignmentMode(equipment);

  // Identificăm gestiunea curentă sau gestiunea de origine.
  const roomId = equipment.stockroomId || equipment.originRoomId;

  const stockroom = roomId
    ? stockrooms?.find((room) => room.id === roomId)
    : undefined;

  // Stabilim dacă gestiunea afișată este cea de origine.
  const isOriginRoom = Boolean(
    !equipment.stockroomId && equipment.originRoomId,
  );

  // Identificăm gestionarul doar când avem acces la informațiile sale.
  const manager =
    allowed("employees") && stockroom?.authorized && stockroom.managerId
      ? employees?.find((employee) => employee.id === stockroom.managerId)
      : undefined;

  return (
    <Box component="section" className="p-3 md:p-6">
      {/* Titlul secțiunii și modul de alocare */}
      <Box className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Box className="flex items-center gap-2">
          <AssignmentIndOutlinedIcon color="primary" />

          <Typography
            component="h2"
            sx={{
              fontSize: 17,
              fontWeight: 600,
              color: "#1e293b",
            }}
          >
            Alocare și gestiune
          </Typography>
        </Box>

        {/* Afișăm modul de alocare pentru echipamentele atribuite. */}
        {showAssignmentMode && (
          <Box className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Typography
              component="span"
              sx={{
                fontSize: 13,
                color: "#64748b",
              }}
            >
              Mod de alocare
            </Typography>

            <Box className="flex items-center text-sm font-medium">
              <AssignmentModeLabel
                mode={equipment.assignmentMode}
                assigned={showAssignmentMode}
              />
            </Box>
          </Box>
        )}
      </Box>

      {/* Informații despre alocarea echipamentului */}
      <Box component="dl" className="m-0 grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Angajatul care are echipamentul în custodie */}
        <DetailItem
          label="Responsabil"
          value={hasCustodian ? displayValue(equipment.custodianName) : "—"}
        />

        {/* Proiectul la care este utilizat echipamentul */}
        <DetailItem
          label="Proiect"
          value={displayValue(equipment.projectName)}
        />

        {/* Departamentul căruia îi aparține echipamentul */}
        <DetailItem
          label="Departament proprietar"
          value={displayValue(equipment.ownerDepartmentName)}
        />

        {/* Departamentul asociat alocării curente */}
        <DetailItem
          label="Departament"
          value={displayValue(equipment.departmentName)}
        />

        {/* Gestiunea curentă sau gestiunea de origine */}
        <DetailItem
          label={isOriginRoom ? "Gestiune de origine" : "Gestiune"}
          value={displayValue(stockroom?.name ?? equipment.stockroomName)}
        />

        {/* Angajatul care administrează gestiunea */}
        <DetailItem label="Gestionar" value={displayValue(manager?.name)} />

        {/* Locația fizică a echipamentului */}
        <DetailItem
          label="Locație"
          value={displayValue(equipment.locationName)}
        />
      </Box>
    </Box>
  );
}

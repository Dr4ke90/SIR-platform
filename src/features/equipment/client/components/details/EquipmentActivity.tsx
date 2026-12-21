"use client";

import { useMemo, useState } from "react";

import {
  Alert,
  Box,
  CircularProgress,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";

import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import SwapHorizRoundedIcon from "@mui/icons-material/SwapHorizRounded";
import EditNoteRoundedIcon from "@mui/icons-material/EditNoteRounded";
import TimelineRoundedIcon from "@mui/icons-material/TimelineRounded";

import { DetailsTable } from "@/shared/components/tables/DetailsTable";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { useHandoverSheets } from "@/features/handovers/client/hooks/useHandoverSheets";

import { useReturnSheets } from "@/features/returns/client/hooks/useReturnSheets";

import { useHandoversMainColumnsConfig } from "@/features/handovers/client/configs/columns/main/handoverColumnsConfig";

import { useChangeLogs } from "@/features/logs/client/hooks/useChangeLogs";

import EquipmentStockHistory from "./EquipmentStockHistory";
import EquipmentChangeLogs from "./EquipmentChangeLogs";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";

// Taburile disponibile în secțiunea de activitate.
type ActivityTab = "movements" | "history" | "changes";

interface EquipmentActivityProps {
  equipment: EnrichedEquipmentType;
}

// Centralizăm documentele și istoricul echipamentului.
export default function EquipmentActivity({
  equipment,
}: EquipmentActivityProps) {
  const allowed = usePermissions();

  // Verificăm accesul la documentele de mișcare.
  const canViewHandovers = allowed("handovers");

  const canViewReturns = allowed("returns");

  const canViewMovements = canViewHandovers || canViewReturns;

  // Stabilim tabul implicit.
  const [activeTab, setActiveTab] = useState<ActivityTab>(
    canViewMovements ? "movements" : "history",
  );

  // Evităm selectarea unui tab devenit inaccesibil.
  const selectedTab =
    activeTab === "movements" && !canViewMovements ? "history" : activeTab;

  // Reutilizăm configurația tabelului proceselor-verbale.
  const columns = useHandoversMainColumnsConfig();

  // Încărcăm documentele conform permisiunilor existente.
  const {
    data: handovers,
    isLoading: isLoadingHandovers,
    isError: isHandoversError,
  } = useHandoverSheets();

  const {
    data: returns,
    isLoading: isLoadingReturns,
    isError: isReturnsError,
  } = useReturnSheets();

  // Urmărim numărul modificărilor disponibile în cache,
  // fără să declanșăm o cerere suplimentară.
  const { total: changesCount, hasData: hasChangesData } = useChangeLogs({
    entityType: "equipment",
    entityId: equipment.id,
    enabled: false,
  });

  // Identificăm documentele asociate echipamentului.
  const movements = useMemo(() => {
    const documentIds = new Set(equipment.pvRef ?? []);

    const documents = [
      ...(canViewHandovers ? (handovers ?? []) : []),
      ...(canViewReturns ? (returns ?? []) : []),
    ];

    return documents.filter((document) => documentIds.has(document.id));
  }, [equipment.pvRef, handovers, returns, canViewHandovers, canViewReturns]);

  // Calculăm numărul operațiunilor de gestiune.
  const historyCount = equipment.stockHistory?.length ?? 0;

  // Centralizăm starea cererilor pentru documente.
  const isLoadingMovements =
    (canViewHandovers && isLoadingHandovers) ||
    (canViewReturns && isLoadingReturns);

  const isMovementsError =
    (canViewHandovers && isHandoversError) ||
    (canViewReturns && isReturnsError);

  return (
    <Box component="section" className="p-3 md:p-6">
      {/* Titlul secțiunii */}
      <Box className="mb-3 flex items-center gap-2">
        <TimelineRoundedIcon color="primary" />

        <Typography
          component="h2"
          sx={{
            fontSize: 17,
            fontWeight: 600,
            color: "#1e293b",
          }}
        >
          Activitate
        </Typography>
      </Box>

      {/* Navigarea între tipurile de activitate */}
      <Box className="border-b border-slate-200">
        <Tabs
          value={selectedTab}
          onChange={(_, value: ActivityTab) => setActiveTab(value)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Activitatea echipamentului"
          sx={{
            minHeight: 44,

            "& .MuiTab-root": {
              minHeight: 44,
              textTransform: "none",
              fontSize: 14,
              fontWeight: 500,
              px: 2,
            },

            "& .Mui-selected": {
              fontWeight: 600,
            },
          }}
        >
          {/* Documentele de predare și retur */}
          {canViewMovements && (
            <Tab
              id="activity-tab-movements"
              aria-controls="activity-panel-movements"
              value="movements"
              icon={<SwapHorizRoundedIcon fontSize="small" />}
              iconPosition="start"
              label={
                isLoadingMovements || isMovementsError
                  ? "Mișcări"
                  : `Mișcări (${movements.length})`
              }
            />
          )}

          {/* Istoricul operațional */}
          <Tab
            id="activity-tab-history"
            aria-controls="activity-panel-history"
            value="history"
            icon={<HistoryRoundedIcon fontSize="small" />}
            iconPosition="start"
            label={`Istoric gestiune (${historyCount})`}
          />

          {/* Modificările proprietăților */}
          <Tab
            id="activity-tab-changes"
            aria-controls="activity-panel-changes"
            value="changes"
            icon={<EditNoteRoundedIcon fontSize="small" />}
            iconPosition="start"
            label={
              hasChangesData ? `Modificări (${changesCount})` : "Modificări"
            }
          />
        </Tabs>
      </Box>

      {/* Conținutul tabului selectat */}
      <Box
        role="tabpanel"
        id={`activity-panel-${selectedTab}`}
        aria-labelledby={`activity-tab-${selectedTab}`}
        className="mt-5 min-w-0"
      >
        {/* Tabelul proceselor-verbale */}
        {selectedTab === "movements" && canViewMovements && (
          <>
            {isLoadingMovements ? (
              <Box className="flex justify-center py-10">
                <CircularProgress size={30} />
              </Box>
            ) : isMovementsError ? (
              <Alert severity="error">
                Nu am putut încărca documentele asociate.
              </Alert>
            ) : (
              <DetailsTable columns={columns} data={movements} />
            )}
          </>
        )}

        {/* Istoricul gestiunii */}
        {selectedTab === "history" && (
          <EquipmentStockHistory history={equipment.stockHistory} />
        )}

        {/* Istoricul modificărilor proprietăților */}
        {selectedTab === "changes" && (
          <EquipmentChangeLogs equipmentId={equipment.id} />
        )}
      </Box>
    </Box>
  );
}

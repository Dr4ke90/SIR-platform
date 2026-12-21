"use client";

import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Typography,
} from "@mui/material";

import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";

import ChangeLogEntry from "./ChangeLogEntry";

import { useChangeLogs } from "@/features/logs/client/hooks/useChangeLogs";

import type { ChangeLogEntity } from "@/features/logs/types/changeLog.type";

interface ChangeLogTimelineProps {
  entityType: ChangeLogEntity;
  entityId: string;
  pageSize?: number;
  fieldLabels?: Readonly<Record<string, string>>;
  formatValue?: (field: string, value: unknown) => string;
}

// Afișăm istoricul cronologic al modificărilor unei entități.
export default function ChangeLogTimeline({
  entityType,
  entityId,
  pageSize = 10,
  fieldLabels,
  formatValue,
}: ChangeLogTimelineProps) {
  const {
    logs,
    total,
    isLoading,
    isError,
    isFetching,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    refetch,
  } = useChangeLogs({
    entityType,
    entityId,
    pageSize,
  });

  // Încărcarea inițială a istoricului.
  if (isLoading) {
    return (
      <Box
        role="status"
        className="flex flex-col items-center justify-center gap-3 py-12"
      >
        <CircularProgress size={30} />

        <Typography variant="body2" color="text.secondary">
          Se încarcă istoricul modificărilor...
        </Typography>
      </Box>
    );
  }

  // Gestionăm eroarea de încărcare inițială.
  if (isError && logs.length === 0) {
    return (
      <Alert
        severity="error"
        action={
          <Button
            color="inherit"
            size="small"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            Reîncearcă
          </Button>
        }
      >
        Istoricul modificărilor nu a putut fi încărcat.
      </Alert>
    );
  }

  // Afișăm un mesaj pentru articolele fără modificări.
  if (logs.length === 0) {
    return (
      <Box className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 py-12">
        <HistoryRoundedIcon
          sx={{
            fontSize: 44,
            color: "#94a3b8",
          }}
        />

        <Typography
          sx={{
            fontSize: 15,
            fontWeight: 600,
            color: "#475569",
          }}
        >
          Nu există modificări înregistrate
        </Typography>

        <Typography variant="body2" color="text.secondary">
          Modificările viitoare vor apărea aici.
        </Typography>
      </Box>
    );
  }

  return (
    <Box className="w-full">
      {/* Informații despre numărul înregistrărilor afișate */}
      <Box className="mb-5 flex items-center justify-between gap-3">
        <Typography variant="body2" color="text.secondary" aria-live="polite">
          Se afișează <strong>{logs.length}</strong> din{" "}
          <strong>{total}</strong> modificări
        </Typography>

        <Button
          size="small"
          startIcon={
            isFetching && !isFetchingNextPage ? (
              <CircularProgress size={16} />
            ) : (
              <RefreshRoundedIcon />
            )
          }
          disabled={isFetching}
          onClick={() => void refetch()}
          sx={{ textTransform: "none" }}
        >
          Reîmprospătează
        </Button>
      </Box>

      {/* Avertizare la eșecul reîmprospătării */}
      {isError && !isFetchNextPageError && (
        <Alert severity="warning" className="mb-4">
          Istoricul nu a putut fi actualizat. Sunt afișate rezultatele încărcate
          anterior.
        </Alert>
      )}

      {/* Lista cronologică a modificărilor */}
      <Box component="ol" className="m-0 list-none p-0">
        {logs.map((log, index) => {
          const isLast = index === logs.length - 1;

          return (
            <Box
              component="li"
              key={log.id}
              className={`relative ${isLast ? "" : "pb-7"}`}
            >
              {/* Linia verticală dintre operațiuni */}
              {!isLast && (
                <Box
                  aria-hidden="true"
                  className="absolute bottom-0 left-[19px] top-10 w-0.5 bg-slate-200"
                />
              )}

              {/* Conținutul unei operațiuni */}
              <ChangeLogEntry
                log={log}
                fieldLabels={fieldLabels}
                formatValue={formatValue}
              />
            </Box>
          );
        })}
      </Box>

      {/* Păstrăm rezultatele existente dacă următoarea pagină eșuează */}
      {isFetchNextPageError && (
        <Alert severity="warning" className="mt-5">
          Nu am putut încărca următoarele modificări.
        </Alert>
      )}

      {/* Încărcarea progresivă a istoricului */}
      {hasNextPage && (
        <Box className="mt-6 flex justify-center">
          <Button
            variant="outlined"
            size="small"
            disabled={isFetching}
            onClick={() => void fetchNextPage({ cancelRefetch: false })}
            startIcon={
              isFetchingNextPage ? (
                <CircularProgress size={16} />
              ) : (
                <ExpandMoreRoundedIcon />
              )
            }
            sx={{
              textTransform: "none",
              borderRadius: 2,
              px: 3,
            }}
          >
            {isFetchingNextPage
              ? "Se încarcă..."
              : isFetchNextPageError
                ? "Reîncearcă"
                : "Încarcă mai multe"}
          </Button>
        </Box>
      )}
    </Box>
  );
}

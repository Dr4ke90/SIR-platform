"use client";

import { Avatar, Box, Chip, Typography } from "@mui/material";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import PersonOutlineRoundedIcon from "@mui/icons-material/PersonOutlineRounded";

import dayjs from "dayjs";

import type { ChangeLogItem } from "@/features/logs/types/changeLog.type";

import { formatChangeLogValue } from "@/features/logs/client/utils/formatChangeLogValue";

interface ChangeLogEntryProps {
  log: ChangeLogItem;
  fieldLabels?: Readonly<Record<string, string>>;
  formatValue?: (field: string, value: unknown) => string;
}

// Generăm inițialele autorului pentru avatar.
function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0))
    .join("")
    .toUpperCase();
}

// Afișăm o singură operațiune din istoricul modificărilor.
export default function ChangeLogEntry({
  log,
  fieldLabels,
  formatValue,
}: ChangeLogEntryProps) {
  const authorName = log.authorName?.trim();
  const changesCount = log.changes.length;

  // Folosim formatterul modulului sau formatterul general.
  const displayValue = (field: string, value: unknown) =>
    formatValue ? formatValue(field, value) : formatChangeLogValue(value);

  return (
    <Box component="article" className="relative flex w-full gap-3 md:gap-4">
      {/* Avatarul autorului */}
      <Avatar
        sx={{
          width: 40,
          height: 40,
          bgcolor: "#dbeafe",
          color: "#1d4ed8",
          fontSize: 14,
          fontWeight: 600,
          border: "2px solid white",
          zIndex: 1,
        }}
      >
        {authorName ? (
          getInitials(authorName)
        ) : (
          <PersonOutlineRoundedIcon fontSize="small" />
        )}
      </Avatar>

      {/* Conținutul operațiunii */}
      <Box className="min-w-0 flex-1">
        {/* Autorul și data modificării */}
        <Box className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Box className="flex flex-wrap items-center gap-2">
            <Typography
              component="span"
              sx={{
                fontSize: 14,
                fontWeight: 600,
                color: "#1e293b",
              }}
            >
              {authorName || "Utilizator necunoscut"}
            </Typography>

            <Chip
              size="small"
              label={
                changesCount === 1
                  ? "1 proprietate modificată"
                  : `${changesCount} proprietăți modificate`
              }
              sx={{
                height: 22,
                fontSize: 11,
                bgcolor: "#eff6ff",
                color: "#2563eb",
              }}
            />
          </Box>

          <Typography
            component="time"
            dateTime={log.modifiedAt}
            sx={{
              fontSize: 12,
              color: "#64748b",
            }}
          >
            {dayjs(log.modifiedAt).format("DD.MM.YYYY, HH:mm")}
          </Typography>
        </Box>

        {/* Lista proprietăților modificate */}
        <Box className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          {log.changes.map((change, index) => (
            <Box
              key={`${log.id}-${change.field}`}
              className={`p-3 ${index > 0 ? "border-t border-slate-100" : ""}`}
            >
              {/* Denumirea proprietății */}
              <Typography
                component="div"
                sx={{
                  mb: 0.75,
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#475569",
                }}
              >
                {fieldLabels?.[change.field] ?? change.field}
              </Typography>

              {/* Compararea valorilor */}
              <Box className="grid grid-cols-1 items-center gap-2 md:grid-cols-[1fr_auto_1fr]">
                {/* Valoarea anterioară */}
                <Box className="min-w-0 rounded-md border border-red-100 bg-red-50 px-3 py-2">
                  <span className="sr-only">Valoare anterioară</span>

                  <Typography
                    component="div"
                    sx={{
                      fontSize: 13,
                      color: "#b91c1c",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {displayValue(change.field, change.oldValue)}
                  </Typography>
                </Box>

                {/* Indicatorul direcției modificării */}
                <Box className="flex justify-center">
                  <ArrowForwardRoundedIcon
                    className="rotate-90 md:rotate-0"
                    sx={{
                      fontSize: 20,
                      color: "#94a3b8",
                    }}
                  />
                </Box>

                {/* Valoarea nouă */}
                <Box className="min-w-0 rounded-md border border-green-100 bg-green-50 px-3 py-2">
                  <span className="sr-only">Valoare nouă</span>

                  <Typography
                    component="div"
                    sx={{
                      fontSize: 13,
                      color: "#15803d",
                      whiteSpace: "pre-wrap",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {displayValue(change.field, change.newValue)}
                  </Typography>
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
}

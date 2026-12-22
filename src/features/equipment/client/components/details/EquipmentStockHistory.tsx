"use client";

import { Avatar, Box, Typography } from "@mui/material";
import AssignmentModeLabel from "@/features/equipment/client/components/AssignmentModeLabel";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";

import dayjs from "dayjs";

import StockStatusLabel from "@/features/equipment/client/components/StockStatusLabel";

import { getStockHistoryConfig } from "@/features/equipment/client/configs/stockHistoryConfig";

import { useEquipmentLogReferences } from "@/features/equipment/client/hooks/useEquipmentLogReferences";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import type { StockHistoryItem } from "@/features/equipment/types/equipmentAssignment.type";

interface EquipmentStockHistoryProps {
  history?: StockHistoryItem[];
}

// Afișăm istoricul operațional al echipamentului.
export default function EquipmentStockHistory({
  history = [],
}: EquipmentStockHistoryProps) {
  const references = useEquipmentLogReferences();
  const allowed = usePermissions();

  // Verificăm permisiunile pentru informațiile asociate.
  const canViewEmployees = allowed("employees");
  const canViewProjects = allowed("projects");

  // Afișăm cele mai recente operațiuni primele,
  // fără să modificăm lista originală.
  const events = [...history].reverse();

  // Tratăm echipamentele fără istoric operațional.
  if (events.length === 0) {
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
          Nu există operațiuni înregistrate
        </Typography>

        <Typography variant="body2" color="text.secondary">
          Operațiunile viitoare vor apărea aici.
        </Typography>
      </Box>
    );
  }

  return (
    <Box className="w-full">
      {/* Numărul total de operațiuni */}
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        <strong>{events.length}</strong>{" "}
        {events.length === 1
          ? "operațiune înregistrată"
          : "operațiuni înregistrate"}
      </Typography>

      {/* Lista cronologică a operațiunilor */}
      <Box component="ol" className="m-0 list-none p-0">
        {events.map((event, index) => {
          const config = getStockHistoryConfig(event.action);

          const Icon = config.icon;

          const isLast = index === events.length - 1;

          // Identificăm entitățile asociate evenimentului.
          const employee =
            canViewEmployees && event.employee
              ? references.employees.get(event.employee)
              : undefined;

          const project =
            canViewProjects && event.project
              ? references.projects.get(event.project)
              : undefined;

          const stockroom = event.stockroomId
            ? references.stockrooms.get(event.stockroomId)
            : undefined;

          const department = event.departmentId
            ? references.departments.get(event.departmentId)
            : undefined;

          const location = event.locationId
            ? references.locations.get(event.locationId)
            : undefined;

          // Verificăm accesul la documentul asociat.
          const canViewDocument =
            (event.action === "Predare" && allowed("handovers")) ||
            (event.action === "Retur" && allowed("returns")) ||
            (event.action === "Recepție" && allowed("entries"));

          // Construim lista informațiilor disponibile.
          const details = [
            {
              label: "Responsabil",
              value: employee,
            },
            {
              label: "Proiect",
              value: project,
            },
            {
              label: "Gestiune",
              value: stockroom,
            },
            {
              label: "Departament",
              value: department,
            },
            {
              label: "Locație",
              value: location,
            },
            {
              label: "Document",
              value: canViewDocument ? event.documentId : undefined,
            },
            {
              label: "Operator",
              value: event.actorName ?? "Utilizator necunoscut",
            },
          ].filter((detail) => Boolean(detail.value));

          return (
            <Box
              component="li"
              key={event._id ?? `${event.at}-${event.action}-${index}`}
              className={`relative ${isLast ? "" : "pb-7"}`}
            >
              {/* Linia verticală dintre evenimente */}
              {!isLast && (
                <Box
                  aria-hidden="true"
                  className="absolute bottom-0 left-[19px] top-10 w-0.5 bg-slate-200"
                />
              )}

              <Box className="relative flex gap-3 md:gap-4">
                {/* Pictograma operațiunii */}
                <Avatar
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: config.backgroundColor,
                    color: config.color,
                    border: "2px solid white",
                    zIndex: 1,
                  }}
                >
                  <Icon fontSize="small" />
                </Avatar>

                {/* Conținutul evenimentului */}
                <Box className="min-w-0 flex-1">
                  {/* Denumirea și data operațiunii */}
                  <Box className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <Typography
                      sx={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: config.color,
                      }}
                    >
                      {event.action}
                    </Typography>

                    <Typography
                      component="time"
                      dateTime={event.at}
                      sx={{
                        fontSize: 12,
                        color: "#64748b",
                      }}
                    >
                      {dayjs(event.at).format("DD.MM.YYYY, HH:mm")}
                    </Typography>
                  </Box>

                  <Box className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                    {/* Tranziția dintre statusuri */}
                    {(event.from || event.to) && (
                      <Box className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm">
                        {event.from && <StockStatusLabel status={event.from} />}

                        {event.from && event.to && (
                          <ArrowForwardRoundedIcon
                            sx={{
                              fontSize: 18,
                              color: "#94a3b8",
                            }}
                          />
                        )}

                        {event.to && <StockStatusLabel status={event.to} />}
                      </Box>
                    )}

                    {/* Modul de alocare stabilit la momentul operațiunii */}
                    {event.assignmentMode && (
                      <Box className="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3 text-sm">
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          fontWeight={500}
                        >
                          Mod de alocare
                        </Typography>

                        <AssignmentModeLabel mode={event.assignmentMode} />
                      </Box>
                    )}

                    {/* Informațiile asociate operațiunii */}
                    {details.length > 0 && (
                      <Box
                        component="dl"
                        className="m-0 grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3"
                      >
                        {details.map((detail) => (
                          <Box key={detail.label} className="min-w-0">
                            <Typography
                              component="dt"
                              sx={{
                                mb: 0.5,
                                fontSize: 11,
                                fontWeight: 600,
                                textTransform: "uppercase",
                                color: "#64748b",
                              }}
                            >
                              {detail.label}
                            </Typography>

                            <Typography
                              component="dd"
                              sx={{
                                m: 0,
                                fontSize: 13,
                                fontWeight: 500,
                                color: "#1e293b",
                                overflowWrap: "anywhere",
                              }}
                            >
                              {detail.value}
                            </Typography>
                          </Box>
                        ))}
                      </Box>
                    )}

                    {/* Motivul operațiunii */}
                    {event.reason?.trim() && (
                      <Box className="border-t border-slate-100 bg-amber-50 px-4 py-3">
                        <Typography
                          sx={{
                            mb: 0.5,
                            fontSize: 11,
                            fontWeight: 600,
                            textTransform: "uppercase",
                            color: "#92400e",
                          }}
                        >
                          Motivul operațiunii
                        </Typography>

                        <Typography
                          sx={{
                            fontSize: 13,
                            color: "#78350f",
                            whiteSpace: "pre-wrap",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {event.reason}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Box>
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

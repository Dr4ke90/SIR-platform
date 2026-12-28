"use client";

import { Button, Stack, Typography } from "@mui/material";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import {
  statuses,
  type StockStatus,
} from "@/features/equipment/types/equipmentAssignment.type";

import { equipmentFilters } from "@/features/equipment/constants/equipmentFilters";

import { useEquipmentStatistics } from "../hooks/useEquipmentStatistics";

// Denumirile filtrelor afișate în bara de statistici.
const STATUS_TITLES: Record<StockStatus | "Neclasificat" | "", string> = {
  "": "Toate",
  Disponibil: "Disponibile",
  Atribuit: "Atribuite",
  Defect: "Defecte",
  "În service": "În service",
  "De casat": "De casat",
  Casat: "Casate",
  Pierdut: "Pierdute",
  Neclasificat: "Neclasificate",
};

// Ordinea filtrelor din navbar.
const STATUS_FILTERS = ["", ...statuses, "Neclasificat"] as const;

export default function InventoryStats() {
  const { user } = useUser();

  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();

  // Reutilizăm statisticile din cache-ul TanStack Query.
  const { data, isError } = useEquipmentStatistics();

  // Determinăm categoria selectată.
  const { selected } = equipmentFilters(user, params.get("categorie"));

  // Afișăm statisticile generale sau categoria selectată.
  const statistics = selected ? data?.groups[selected.value] : data;

  const activeStatus = params.get("status") ?? "";

  // Actualizăm filtrul de status păstrând categoria.
  function selectStatus(status: string) {
    const query = new URLSearchParams(params.toString());

    if (status) {
      query.set("status", status);
    } else {
      query.delete("status");
    }

    router.replace(query.size ? `${path}?${query}` : path, { scroll: false });
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      sx={{
        flex: 1,
        minWidth: 0,
        overflowX: "auto",
        mx: 2,
      }}
    >
      <Typography variant="h6">Inventar</Typography>

      {STATUS_FILTERS.map((key) => {
        // Citim direct contoarele calculate pe server.
        const count =
          key === "" ? statistics?.total : statistics?.statuses[key];

        return (
          <Button
            key={key}
            size="small"
            color="inherit"
            aria-pressed={activeStatus === key}
            variant={activeStatus === key ? "outlined" : "text"}
            sx={{
              whiteSpace: "nowrap",
              flexShrink: 0,
              textTransform: "none",
            }}
            onClick={() => selectStatus(key)}
          >
            {STATUS_TITLES[key]}

            <span className="ml-2 opacity-70">
              {count ?? (isError ? "—" : "…")}
            </span>
          </Button>
        );
      })}
    </Stack>
  );
}

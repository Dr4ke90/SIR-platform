"use client";

import { Button, Stack, Typography } from "@mui/material";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useUser } from "@/features/auth/client/contexts/AuthContext";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import { MOVEMENT_FILTERS } from "@/features/movements/constants/movementFilters";

import { getMovementFilter } from "@/features/movements/utils/movementFilters";

import { useMovementStatistics } from "@/features/movements/client/hooks/useMovementStatistics";

// Afișăm statisticile și filtrele rapide ale modulului Mișcări.
export default function MovementStats() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const { user } = useUser();
  const allowed = usePermissions();

  // Încărcăm statisticile reale ale documentelor.
  const { data, isLoading, isError } = useMovementStatistics();

  // Identificăm categoria selectată din URL.
  const selectedFilter = getMovementFilter(params.get("categorie"));

  // Asociem statisticile primite cu filtrele din navbar.
  const counts = {
    "": data?.total,
    predari: data?.handovers,
    retururi: data?.returns,
    transferuri: data?.transfers,
    responsabil: data?.responsibilityTransfers,
  };

  // Afișăm exclusiv categoriile accesibile utilizatorului.
  const visibleFilters = MOVEMENT_FILTERS.filter((filter) => {
    switch (filter.key) {
      case "":
        return allowed("handovers") || allowed("returns");

      case "predari":
        return allowed("handovers");

      case "retururi":
        return allowed("returns");

      case "transferuri":
      case "responsabil":
        return user?.role === "admin";

      default:
        return false;
    }
  });

  // Actualizăm categoria fără reîncărcarea paginii.
  const handleFilterChange = (key: string) => {
    const query = new URLSearchParams(params.toString());

    if (key) {
      query.set("categorie", key);
    } else {
      query.delete("categorie");
    }

    // Revenim la prima pagină când schimbăm categoria.
    query.delete("page");

    router.replace(pathname + (query.size ? `?${query.toString()}` : ""), {
      scroll: false,
    });
  };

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
      {/* Denumirea modulului */}
      <Typography variant="h6" sx={{ whiteSpace: "nowrap" }}>
        Mișcări
      </Typography>

      {/* Filtrele rapide și statisticile autorizate */}
      {visibleFilters.map((filter) => {
        const isActive = selectedFilter.key === filter.key;

        const count = counts[filter.key];

        return (
          <Button
            key={filter.key}
            size="small"
            color="inherit"
            aria-pressed={isActive}
            variant={isActive ? "outlined" : "text"}
            onClick={() => handleFilterChange(filter.key)}
            sx={{
              whiteSpace: "nowrap",
              flexShrink: 0,
              textTransform: "none",
            }}
          >
            {filter.label}

            {/* Diferențiem încărcarea de lipsa documentelor */}
            <span className="ml-2 opacity-70">
              {isLoading ? "…" : isError ? "—" : (count ?? 0)}
            </span>
          </Button>
        );
      })}
    </Stack>
  );
}

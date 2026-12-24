"use client";

import { Button, Stack, Typography } from "@mui/material";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { MOVEMENT_FILTERS } from "@/features/movements/constants/movementFilters";

import {
  getMovementCounts,
  getMovementFilter,
} from "@/features/movements/utils/movementFilters";

import { MOVEMENT_MOCK_DATA } from "@/features/movements/client/mocks/movementMockData";

// Afișăm statisticile și filtrele rapide ale modulului Mișcări.
export default function MovementStats() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  // Identificăm categoria selectată din URL.
  const selectedFilter = getMovementFilter(params.get("categorie"));

  // Calculăm statisticile folosind datele demonstrative.
  const counts = getMovementCounts(MOVEMENT_MOCK_DATA);

  // Actualizăm filtrul fără reîncărcarea paginii.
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

      {/* Filtrele rapide și numărul documentelor */}
      {MOVEMENT_FILTERS.map((filter) => {
        const isActive = selectedFilter.key === filter.key;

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

            <span className="ml-2 opacity-70">{counts[filter.key] ?? 0}</span>
          </Button>
        );
      })}
    </Stack>
  );
}

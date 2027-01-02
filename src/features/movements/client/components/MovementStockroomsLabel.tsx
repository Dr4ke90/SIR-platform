"use client";

import { Stack, Tooltip, Typography } from "@mui/material";

import type { MovementStockroomSummary } from "@/features/movements/types/movementListItem.type";

interface MovementStockroomsLabelProps {
  stockrooms: MovementStockroomSummary[];
}

const MovementStockroomsLabel = ({
  stockrooms,
}: Readonly<MovementStockroomsLabelProps>) => {
  // Documentele fără gestiuni identificate.
  if (!stockrooms?.length) {
    return <span>—</span>;
  }

  // Afișăm direct denumirea unei singure gestiuni.
  if (stockrooms.length === 1) {
    return (
      <span className="whitespace-nowrap">{stockrooms[0].stockroomName}</span>
    );
  }

  // Ordonăm alfabetic gestiunile fără modificarea datelor originale.
  const sortedStockrooms = [...stockrooms].sort((a, b) =>
    a.stockroomName.localeCompare(b.stockroomName, "ro"),
  );

  // Afișăm distribuția echipamentelor pentru fiecare gestiune.
  return (
    <Tooltip
      arrow
      placement="top"
      title={
        <Stack spacing={0.75} sx={{ p: 0.5 }}>
          {sortedStockrooms.map((stockroom) => (
            <Stack
              key={stockroom.stockroomId}
              direction="row"
              justifyContent="space-between"
              alignItems="center"
              spacing={3}
            >
              <Typography variant="caption">
                {stockroom.stockroomName}
              </Typography>

              <Typography variant="caption" fontWeight={700}>
                {stockroom.itemCount}
              </Typography>
            </Stack>
          ))}
        </Stack>
      }
    >
      <Typography
        component="span"
        tabIndex={0}
        sx={{
          color: "primary.main",
          fontSize: "inherit",
          fontWeight: 500,
          cursor: "help",
          whiteSpace: "nowrap",
        }}
      >
        Multiple ({stockrooms.length})
      </Typography>
    </Tooltip>
  );
};

export default MovementStockroomsLabel;

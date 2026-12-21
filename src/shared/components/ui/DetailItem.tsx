import type { ReactNode } from "react";

import { Box, Typography } from "@mui/material";

interface DetailItemProps {
  label: string;
  value?: string | number | null;
  children?: ReactNode;
  className?: string;
}

// Afișăm o proprietate în cadrul unei pagini de detalii.
// Permitem atât valori simple, cât și componente editabile.
export default function DetailItem({
  label,
  value,
  children,
  className = "",
}: DetailItemProps) {
  // Afișăm o liniuță pentru valorile inexistente.
  const displayedValue =
    value === undefined ||
    value === null ||
    (typeof value === "string" && !value.trim())
      ? "—"
      : String(value);

  return (
    <Box
      component="div"
      className={`min-w-0 rounded-lg border border-slate-200 bg-slate-50 p-3 ${className}`}
    >
      {/* Denumirea proprietății */}
      <Typography
        component="dt"
        sx={{
          mb: 0.75,
          fontSize: 11,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "#64748b",
        }}
      >
        {label}
      </Typography>

      {/* Valoarea proprietății sau componenta editabilă */}
      <Box component="dd" className="m-0 min-w-0">
        {children ?? (
          <Typography
            component="div"
            sx={{
              display: "flex",
              alignItems: "center",
              minHeight: 40,
              fontSize: 14,
              fontWeight: 500,
              color: "#0f172a",
              overflowWrap: "anywhere",
              whiteSpace: "pre-wrap",
            }}
          >
            {displayedValue}
          </Typography>
        )}
      </Box>
    </Box>
  );
}

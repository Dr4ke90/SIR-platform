"use client";

import { useRouter } from "next/navigation";

import {
  Box,
  Button,
  Typography,
} from "@mui/material";

import {
  ArrowBack,
  Save,
} from "@mui/icons-material";

import StockStatusMenu from "@/features/equipment/client/components/StockStatusMenu";

import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";

import type { EquipmentType } from "@/features/equipment/types/equipment.type";

interface EquipmentHeaderProps {
  equipment: EquipmentType;
  editable: boolean;
  isDirty: boolean;
  isSubmitting: boolean;
  onSave: () => void;
}

// Antetul paginii de detalii a echipamentului.
export default function EquipmentHeader({
  equipment,
  editable,
  isDirty,
  isSubmitting,
  onSave,
}: EquipmentHeaderProps) {
  const router = useRouter();

  // Încărcăm gestiunile necesare schimbării statusului.
  const { data: stockrooms } = useStockrooms();

  return (
    <Box className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
      {/* Navigare și identificarea echipamentului */}
      <Box className="flex items-center gap-4">
        <Button
          variant="outlined"
          startIcon={<ArrowBack />}
          onClick={() => router.back()}
          sx={{
            textTransform: "none",
            flexShrink: 0,
          }}
        >
          Înapoi
        </Button>

        <Box className="min-w-0">
          {/* Codul și modelul echipamentului */}
          <Typography
            component="h1"
            sx={{
              fontSize: 22,
              fontWeight: 600,
              color: "#0f172a",
              overflowWrap: "anywhere",
            }}
          >
            {equipment.id}

            {equipment.model && (
              <>
                <span className="mx-2 text-slate-400">
                  ·
                </span>

                {equipment.model}
              </>
            )}
          </Typography>

          {/* Tipul și categoria echipamentului */}
          <Typography
            sx={{
              fontSize: 13,
              color: "#64748b",
            }}
          >
            {[equipment.type, equipment.category]
              .filter(Boolean)
              .join(" · ")}
          </Typography>
        </Box>
      </Box>

      {/* Statusul operațional și acțiunile disponibile */}
      <Box className="flex flex-wrap items-center gap-3">
        <StockStatusMenu
          key={equipment.id}
          item={equipment}
          rooms={stockrooms}
          editable={editable && !isSubmitting}
        />

        {/* Salvarea modificărilor formularului */}
        {editable && (
          <Button
            variant="contained"
            startIcon={<Save />}
            disabled={!isDirty || isSubmitting}
            onClick={onSave}
            sx={{
              textTransform: "none",
              boxShadow: "none",
            }}
          >
            {isSubmitting
              ? "Se salvează..."
              : "Salvează"}
          </Button>
        )}
      </Box>
    </Box>
  );
}
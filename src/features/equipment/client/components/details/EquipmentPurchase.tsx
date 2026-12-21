"use client";

import { Box, Chip, Typography } from "@mui/material";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";

import dayjs from "dayjs";

import type { Control } from "react-hook-form";

import DetailItem from "@/shared/components/ui/DetailItem";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";

import { usePermissions } from "@/features/permissions/client/usePermissions";

import type { EnrichedEquipmentType } from "@/features/equipment/types/enrichedEquipment.type";
import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";

interface EquipmentPurchaseProps {
  equipment: EnrichedEquipmentType;
  control: Control<EquipmentEditForm>;
  editable: boolean;
}

// Afișăm informațiile comerciale și documentele
// asociate achiziției echipamentului.
export default function EquipmentPurchase({
  equipment,
  control,
  editable,
}: EquipmentPurchaseProps) {
  const allowed = usePermissions();

  // Verificăm permisiunile modulelor asociate.
  const canViewEntries = allowed("entries", "view");

  const canViewRequirements = allowed("requirements", "view");

  // Formatăm data achiziției pentru afișare.
  const purchaseDate =
    equipment.purchaseDate && dayjs(equipment.purchaseDate).isValid()
      ? dayjs(equipment.purchaseDate).format("DD.MM.YYYY")
      : "—";

  return (
    <Box component="section" className="p-3 md:p-6">
      {/* Titlul secțiunii */}
      <Box className="mb-4 flex items-center gap-2">
        <ReceiptLongOutlinedIcon color="primary" />

        <Typography
          component="h2"
          sx={{
            fontSize: 17,
            fontWeight: 600,
            color: "#1e293b",
          }}
        >
          Achiziție
        </Typography>
      </Box>

      {/* Informațiile despre achiziție */}
      <Box component="dl" className="m-0 grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Datele documentului de achiziție */}
        {canViewEntries && (
          <>
            <DetailItem
              label="Referință factură"
              value={equipment.refInvoice === "-" ? null : equipment.refInvoice}
            />

            <DetailItem label="Data achiziției" value={purchaseDate} />

            <DetailItem label="Furnizor" value={equipment.vendorName} />
          </>
        )}

        {/* Cererea de materiale asociată achiziției */}
        {canViewRequirements && (
          <DetailItem
            label="Cerere materiale"
            value={
              equipment.requirementId === "-" ? null : equipment.requirementId
            }
          />
        )}

        {/* Prețul unitar al echipamentului */}
        <DetailItem label="Preț unitar (RON)">
          <ControlledTextField
            name="price"
            control={control}
            required
            requiredText="Prețul este obligatoriu."
            disabled={!editable}
            className="w-full"
          />
        </DetailItem>

        {/* Starea fizică a echipamentului */}
        <DetailItem label="Stare fizică">
          <Box className="flex min-h-10 items-center">
            {equipment.status ? (
              <Chip
                label={equipment.status}
                size="small"
                variant="outlined"
                color={equipment.status === "Nou" ? "success" : "default"}
                sx={{
                  fontWeight: 500,
                }}
              />
            ) : (
              <Typography variant="body2">—</Typography>
            )}
          </Box>
        </DetailItem>
      </Box>
    </Box>
  );
}

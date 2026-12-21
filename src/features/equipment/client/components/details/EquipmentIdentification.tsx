"use client";

import { Box, Typography } from "@mui/material";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";

import type { Control } from "react-hook-form";

import DetailItem from "@/shared/components/ui/DetailItem";
import ControlledTextField from "@/shared/components/ui/ControlledTextField";

import { device } from "@/features/permissions/policy";

import type { EquipmentType } from "@/features/equipment/types/equipment.type";
import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";

interface EquipmentIdentificationProps {
  equipment: EquipmentType;
  control: Control<EquipmentEditForm>;
  editable: boolean;
}

// Afișăm proprietățile tehnice și de identificare ale echipamentului.
export default function EquipmentIdentification({
  equipment,
  control,
  editable,
}: EquipmentIdentificationProps) {
  // Identificăm dispozitivele care au proprietăți specifice telefoniei.
  const resource = device(equipment);

  const isMobileDevice = resource === "phones" || resource === "tablets";

  return (
    <Box component="section" className="p-3 md:p-6">
      {/* Titlul secțiunii */}
      <Box className="mb-4 flex items-center gap-2">
        <Inventory2OutlinedIcon color="primary" />

        <Typography
          component="h2"
          sx={{
            fontSize: 17,
            fontWeight: 600,
            color: "#1e293b",
          }}
        >
          Identificare
        </Typography>
      </Box>

      {/* Proprietățile echipamentului */}
      <Box component="dl" className="m-0 grid grid-cols-1 gap-3 md:grid-cols-6">
        {/* Informații de identificare */}
        <DetailItem
          label="Cod inventar"
          value={equipment.id}
          className="md:col-span-2"
        />

        <DetailItem
          label="Categorie"
          value={equipment.category}
          className="md:col-span-2"
        />

        <DetailItem
          label="Tip echipament"
          value={equipment.type}
          className="md:col-span-2"
        />

        {/* Modelul echipamentului */}
        <DetailItem label="Model" className="md:col-span-3">
          <ControlledTextField
            name="model"
            control={control}
            required
            requiredText="Modelul este obligatoriu."
            disabled={!editable}
            className="w-full"
          />
        </DetailItem>

        {/* Seria echipamentului */}
        <DetailItem label="Serie" className="md:col-span-3">
          <ControlledTextField
            name="series"
            control={control}
            required
            requiredText="Seria este obligatorie."
            disabled={!editable}
            className="w-full"
          />
        </DetailItem>

        {/* Configurația tehnică */}
        <DetailItem label="Configurație" className="col-span-full">
          <ControlledTextField
            name="config"
            control={control}
            required
            requiredText="Configurația este obligatorie."
            disabled={!editable}
            multiline
            minRows={2}
            className="w-full"
          />
        </DetailItem>

        {/* Proprietăți specifice telefoanelor și tabletelor */}
        {isMobileDevice && (
          <>
            <DetailItem
              label="IMEI"
              value={equipment.imei}
              className="md:col-span-2"
            />

            <DetailItem
              label="Serie SIM"
              value={equipment.simSn}
              className="md:col-span-2"
            />

            <DetailItem
              label="Număr SIM"
              value={equipment.simNo}
              className="md:col-span-2"
            />
          </>
        )}
      </Box>
    </Box>
  );
}

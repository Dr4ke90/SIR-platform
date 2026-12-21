"use client";

import { Box, Typography } from "@mui/material";
import NotesOutlinedIcon from "@mui/icons-material/NotesOutlined";

import type { Control } from "react-hook-form";

import ControlledTextField from "@/shared/components/ui/ControlledTextField";

import type { EquipmentEditForm } from "@/features/equipment/types/equipmentEditForm.type";

interface EquipmentNotesProps {
  control: Control<EquipmentEditForm>;
  editable: boolean;
}

// Afișăm și edităm notițele asociate echipamentului.
export default function EquipmentNotes({
  control,
  editable,
}: EquipmentNotesProps) {
  return (
    <Box component="section" className="p-3 md:p-6">
      {/* Titlul secțiunii */}
      <Box className="mb-4 flex items-center gap-2">
        <NotesOutlinedIcon color="primary" />

        <Typography
          component="h2"
          sx={{
            fontSize: 17,
            fontWeight: 600,
            color: "#1e293b",
          }}
        >
          Notițe
        </Typography>
      </Box>

      {/* Notițele sunt salvate împreună cu celelalte
          proprietăți ale echipamentului. */}
      <ControlledTextField
        name="notes"
        control={control}
        label="Notițe echipament"
        className="w-full"
        multiline
        minRows={5}
        disabled={!editable}
      />
    </Box>
  );
}

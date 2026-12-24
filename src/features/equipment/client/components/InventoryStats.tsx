"use client";
import { Button, Stack, Typography } from "@mui/material";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, device } from "@/features/permissions/policy";
import {
  statuses,
  stockLabel,
  type StockStatus,
} from "@/features/equipment/types/equipmentAssignment.type";
import {
  equipmentFilters,
  matchesGroup,
} from "../../constants/equipmentFilters";
import { useEquipment } from "../hooks/useEquipment";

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

// Ordinea filtrelor din bara de statistici.
const STATUS_FILTERS = ["", ...statuses, "Neclasificat"] as const;

export default function InventoryStats() {
  const { user } = useUser();
  const { data } = useEquipment();
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const { selected } = equipmentFilters(user, params.get("categorie"));
  const counts = new Map<string, number>();
  for (const item of data ?? []) {
    if (!can(user, device(item)) || (selected && !matchesGroup(item, selected)))
      continue;
    for (const key of ["", stockLabel(item)])
      counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  return (
    <Stack
      direction="row"
      spacing={1}
      alignItems="center"
      sx={{ flex: 1, minWidth: 0, overflowX: "auto", mx: 2 }}
    >
      <Typography variant="h6">Inventar</Typography>
      {STATUS_FILTERS.map((key) => (
        <Button
          key={key}
          size="small"
          color="inherit"
          aria-pressed={(params.get("status") ?? "") === key}
          variant={(params.get("status") ?? "") === key ? "outlined" : "text"}
          sx={{ whiteSpace: "nowrap", flexShrink: 0, textTransform: "none" }}
          onClick={() => {
            const query = new URLSearchParams(params.toString());
            if (key) query.set("status", key);
            else query.delete("status");
            router.replace(path + (query.size ? "?" + query : ""), {
              scroll: false,
            });
          }}
        >
          {STATUS_TITLES[key]}
          <span className="ml-2 opacity-70">
            {data ? (counts.get(key) ?? 0) : "…"}
          </span>
        </Button>
      ))}
    </Stack>
  );
}

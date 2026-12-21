"use client";
import { Stack, Typography } from "@mui/material";
import { useStockrooms } from "@/features/stockrooms/client/hooks/useStockrooms";
import StockStatusMenu from "./StockStatusMenu";
import type { EquipmentType } from "../../types/equipment.type";

type StockProps = Readonly<{
  item: EquipmentType;
  editable: boolean;
}>;

export default function StockDetails({ item, editable }: StockProps) {
  const { data } = useStockrooms();
  return (
    <Stack spacing={2} className="p-5">
      <Stack direction="row" spacing={1} alignItems="center">
        <Typography variant="h6">Status</Typography>
        <StockStatusMenu item={item} rooms={data} editable={editable} />
      </Stack>
      <Typography variant="subtitle1">Istoric articol</Typography>
      {item.stockHistory
        ?.slice()
        .reverse()
        .map((h, i) => (
          <div key={i}>
            {new Date(h.at).toLocaleString("ro-RO")} · {h.action} {h.documentId}{" "}
            · {h.from} → {h.to} · {h.reason} · Operator{" "}
            {h.actorName ?? "Utilizator necunoscut"}
          </div>
        ))}
    </Stack>
  );
}

"use client";

import { ToggleButton, ToggleButtonGroup } from "@mui/material";

interface Props<T extends string> {
  label: string;
  items: readonly { value: T; label: string; count?: number }[];
  selected: T;
  onSelect: (value: T) => void;
}

// Păstrăm întotdeauna o selecție, inclusiv la apăsarea repetată a aceluiași buton.
export default function QuickFilters<T extends string>({ label, items, selected, onSelect }: Props<T>) {
  return (
    <ToggleButtonGroup exclusive size="small" value={selected} aria-label={label}
      onChange={(_, value: T | null) => { if (value !== null) onSelect(value); }}
      sx={{ flexWrap: "wrap", gap: 1 }}>
      {items.map(item => (
        <ToggleButton key={item.value} value={item.value} sx={{
          "&&": { m: 0, border: "1px solid", borderColor: "divider", borderRadius: 2, px: 1.5, textTransform: "none" },
          "&&.Mui-selected, &&.Mui-selected:hover": { bgcolor: "primary.main", color: "white" },
        }}>
          {item.label}
          {item.count !== undefined && <span className="ml-2 text-xs tabular-nums">{item.count}</span>}
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

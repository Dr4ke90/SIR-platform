"use client";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import { MOVEMENT_TYPE_CONFIG } from "@/features/movements/client/configs/movementTypeConfig";

import { isMovementType } from "@/features/movements/utils/isMovementType";

import type { MovementType } from "@/features/movements/types/movement.type";

// Proprietățile componentei sunt utilizate exclusiv local.
interface MovementTypeLabelProps {
  type?: MovementType | null;
  variant?: "compact" | "detailed";
}

// Returnăm denumirea tipului de mișcare pentru afișare,
// filtrare, sortare și căutare în tabel.
export function getMovementTypeLabel(
  type?: MovementType | null,
  variant: "compact" | "detailed" = "compact",
): string {
  if (!isMovementType(type)) {
    return "—";
  }

  return variant === "compact"
    ? MOVEMENT_TYPES[type].shortLabel
    : MOVEMENT_TYPES[type].label;
}

// Afișăm tipul procesului-verbal împreună cu pictograma asociată.
export default function MovementTypeLabel({
  type,
  variant = "compact",
}: Readonly<MovementTypeLabelProps>) {
  // Tratăm valorile inexistente sau necunoscute.
  if (!isMovementType(type)) {
    return <span className="text-slate-400">—</span>;
  }

  const config = MOVEMENT_TYPE_CONFIG[type];
  const Icon = config.icon;

  const label = getMovementTypeLabel(type, variant);

  // Varianta compactă utilizată în tabele.
  if (variant === "compact") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <Icon
          aria-hidden="true"
          sx={{
            fontSize: 17,
            color: config.color,
            flexShrink: 0,
          }}
        />

        {label}
      </span>
    );
  }

  // Varianta detaliată utilizată în formulare
  // și în pagina individuală a procesului-verbal.
  return (
    <span
      className="inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium"
      style={{
        color: config.color,
        backgroundColor: config.backgroundColor,
      }}
    >
      <Icon
        aria-hidden="true"
        sx={{
          fontSize: 20,
          flexShrink: 0,
        }}
      />

      {label}
    </span>
  );
}

import { MovementError } from "@/features/movements/server/errors/MovementError";

// Verificăm dacă valoarea primită este un obiect.
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Validăm și normalizăm câmpurile text obligatorii.
export function requiredText(
  value: unknown,
  message: string,
  field: string,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new MovementError(message, 400, field);
  }

  return value.trim();
}

// Validăm și normalizăm câmpurile text opționale.
export function optionalText(
  value: unknown,
  message: string,
  field: string,
): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (typeof value !== "string") {
    throw new MovementError(message, 400, field);
  }

  return value.trim() || undefined;
}

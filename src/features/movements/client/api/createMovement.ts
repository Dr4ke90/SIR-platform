import axios from "axios";

import type {
  CreateMovementInput,
  CreateMovementResponse,
} from "@/features/movements/types/createMovement.type";

// Transmitem procesul-verbal către server pentru validare
// și salvare tranzacțională.
export async function createMovement(
  input: CreateMovementInput,
): Promise<CreateMovementResponse> {
  const { data } = await axios.post<CreateMovementResponse>(
    "/api/movements",
    input,
  );

  return data;
}

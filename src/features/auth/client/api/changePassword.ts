import axios from "axios";

import type {
  ChangePasswordRequest,
  ChangePasswordSuccess,
  ChangePasswordError,
} from "../../types/changePassword.type";

// Gestionăm erorile primite de la endpoint-ul
// de schimbare a parolei.
export class ChangePasswordApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ChangePasswordApiError";
  }
}

// Transmitem către server exclusiv parola actuală
// și parola nouă.
export async function changePassword(
  data: ChangePasswordRequest,
): Promise<ChangePasswordSuccess> {
  try {
    const response = await axios.patch<ChangePasswordSuccess>(
      "/api/auth/change-password",
      {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      },
    );

    return response.data;
  } catch (error) {
    // Extragem mesajul și durata blocării temporare
    // din răspunsul API.
    if (axios.isAxiosError<ChangePasswordError>(error)) {
      throw new ChangePasswordApiError(
        error.response?.data?.error ??
          "Schimbarea parolei nu a putut fi procesată.",
        error.response?.status ?? 0,
        error.response?.data?.retryAfter,
      );
    }

    // Gestionăm erorile neașteptate.
    throw new ChangePasswordApiError("A apărut o eroare neașteptată.", 0);
  }
}

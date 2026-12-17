"use client";

import { useRef } from "react";
import { useMutation } from "@tanstack/react-query";

import {
  changePassword,
  ChangePasswordApiError,
} from "../api/changePassword";

import type {
  ChangePasswordRequest,
  ChangePasswordSuccess,
} from "../../types/changePassword.type";

// Gestionăm schimbarea parolei utilizatorului autentificat.
export function useChangePassword() {
  // Păstrăm temporar datele cererii în afara
  // cache-ului de mutații React Query.
  const credentialsRef = useRef<ChangePasswordRequest | null>(
    null,
  );

  // Prevenim trimiterea simultană a mai multor cereri.
  const submittingRef = useRef(false);

  const mutation = useMutation<
    ChangePasswordSuccess,
    ChangePasswordApiError,
    void
  >({
    mutationKey: ["auth", "changePassword"],

    mutationFn: async () => {
      const credentials = credentialsRef.current;

      if (!credentials) {
        throw new ChangePasswordApiError(
          "Datele pentru schimbarea parolei lipsesc.",
          400,
        );
      }

      // Eliminăm referința imediat după preluarea datelor.
      credentialsRef.current = null;

      return changePassword(credentials);
    },

    // Nu repetăm automat cererile care conțin parole.
    retry: false,

    // Nu păstrăm operația în așteptare pentru reluare
    // automată la restabilirea conexiunii.
    networkMode: "always",

    // Eliminăm mutația din cache când devine inactivă.
    gcTime: 0,
  });

  // Expunem o funcție dedicată trimiterii formularului.
  async function submitChangePassword(
    data: ChangePasswordRequest,
  ): Promise<ChangePasswordSuccess> {
    if (submittingRef.current) {
      throw new ChangePasswordApiError(
        "Schimbarea parolei este deja în curs.",
        409,
      );
    }

    submittingRef.current = true;

    credentialsRef.current = {
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    };

    try {
      return await mutation.mutateAsync();
    } finally {
      // Curățăm referințele inclusiv în cazul unei erori.
      credentialsRef.current = null;
      submittingRef.current = false;
    }
  }

  return {
    submitChangePassword,
    isPending: mutation.isPending,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    error: mutation.error,
    reset: mutation.reset,
  };
}
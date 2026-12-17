import { NextResponse } from "next/server";

import { currentSession } from "@/features/auth/server/session";

import {
  changePassword,
  ChangePasswordError,
} from "@/features/auth/server/services/changePassword.service";

import { sessionCookie, signToken } from "@/infrastructure/auth/auth";

import type { ChangePasswordResponse } from "@/features/auth/types/changePassword.type";

// Construim răspunsurile fără stocarea acestora în cache.
function passwordResponse(body: ChangePasswordResponse, status: number) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
    },
  });
}

// Parola a fost schimbată, dar sesiunea trebuie refăcută.
function reauthenticationResponse() {
  const response = passwordResponse(
    {
      success: true,
      message: "Parola a fost schimbată. Autentifică-te din nou.",
      requiresReauthentication: true,
    },
    200,
  );

  // Eliminăm cookie-ul sesiunii anterioare.
  response.cookies.set({
    ...sessionCookie,
    value: "",
    maxAge: 0,
    expires: new Date(0),
  });

  return response;
}

// Gestionăm schimbarea parolei utilizatorului autentificat.
export async function PATCH(request: Request) {
  try {
    // 1. Verificăm sesiunea curentă pe server.
    const session = await currentSession();

    if (!session) {
      return passwordResponse(
        {
          success: false,
          error: "Sesiunea nu mai este validă.",
        },
        401,
      );
    }

    // 2. Acceptăm exclusiv cereri JSON.
    const contentType = request.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase();

    if (contentType !== "application/json") {
      return passwordResponse(
        {
          success: false,
          error: "Formatul cererii este invalid.",
        },
        415,
      );
    }

    // 3. Citim datele transmise de formular.
    const body: unknown = await request.json().catch(() => null);

    // 4. Identitatea utilizatorului provine exclusiv
    // din sesiunea verificată pe server.
    const result = await changePassword(session.user.id, session.item, body);

    // 5. Verificăm dacă sesiunea a putut fi reînnoită.
    if (result.requiresReauthentication || !result.newSid) {
      return reauthenticationResponse();
    }

    // 6. Calculăm durata rămasă a sesiunii.
    const remainingSeconds = Math.floor((result.expiresAt - Date.now()) / 1000);

    if (remainingSeconds <= 0) {
      return reauthenticationResponse();
    }

    try {
      // 7. Generăm JWT-ul pentru sesiunea reînnoită.
      const token = await signToken({
        id: result.userId,
        sid: result.newSid,
        expiresAt: result.expiresAt,
      });

      // 8. Construim răspunsul public fără date interne.
      const response = passwordResponse(
        {
          success: true,
          message: "Parola a fost schimbată cu succes.",
          requiresReauthentication: false,
        },
        200,
      );

      // 9. Actualizăm cookie-ul fără să prelungim
      // durata maximă a sesiunii inițiale.
      response.cookies.set({
        ...sessionCookie,
        value: token,
        maxAge: Math.min(remainingSeconds, sessionCookie.maxAge),
      });

      return response;
    } catch {
      // Parola a fost deja salvată, dar emiterea
      // noului token nu a putut fi finalizată.
      console.error("Generarea tokenului după schimbarea parolei a eșuat.");

      return reauthenticationResponse();
    }
  } catch (error) {
    // 10. Gestionăm erorile cunoscute ale serviciului.
    if (error instanceof ChangePasswordError) {
      const response = passwordResponse(
        {
          success: false,
          error: error.message,
          retryAfter: error.retryAfter,
        },
        error.status,
      );

      // Informăm clientul când poate încerca din nou.
      if (error.retryAfter !== undefined) {
        response.headers.set("Retry-After", String(error.retryAfter));
      }

      return response;
    }

    // 11. Nu expunem detalii despre erorile interne.
    console.error("Eroare internă la schimbarea parolei.");

    return passwordResponse(
      {
        success: false,
        error: "Schimbarea parolei nu a putut fi procesată.",
      },
      500,
    );
  }
}

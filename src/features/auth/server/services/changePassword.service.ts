import "server-only";

import bcrypt from "bcrypt";

import { getUserCredentialsById } from "@/features/users/server/repositories/usersRepo";

import { validatePasswordPolicy } from "@/features/auth/utils/passwordPolicy";

import { renewSessionAfterPasswordChange } from "./session.service";
import type { SessionGroup } from "../models/session.model";

import { audit } from "@/features/audit/server/audit";

import { limitedPasswordChange } from "./loginAttempt.service";

// Gestionăm erorile specifice schimbării parolei.
export class ChangePasswordError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ChangePasswordError";
  }
}

// Schimbăm parola utilizatorului autentificat.
async function executePasswordChange(
  userId: string,
  currentSession: SessionGroup["active"][number],
  body: unknown,
) {
  // 1. Validăm structura datelor primite.
  if (
    !body ||
    typeof body !== "object" ||
    !("currentPassword" in body) ||
    typeof body.currentPassword !== "string" ||
    !body.currentPassword ||
    !("newPassword" in body) ||
    typeof body.newPassword !== "string" ||
    !body.newPassword
  ) {
    throw new ChangePasswordError("Completează toate câmpurile obligatorii.");
  }

  const { currentPassword, newPassword } = body;

  // 2. Verificăm respectarea politicii de parole.
  const validationError = validatePasswordPolicy(newPassword);

  if (validationError) {
    throw new ChangePasswordError(validationError);
  }

  // 3. Obținem contul activ și credențialele acestuia.
  const account = await getUserCredentialsById(userId);

  if (!account) {
    throw new ChangePasswordError("Sesiunea nu mai este validă.", 401);
  }

  // 4. Verificăm dacă sesiunea este încă valabilă
  // față de versiunea curentă a contului.
  if ((account.sessionVersion ?? "") !== currentSession.version) {
    throw new ChangePasswordError(
      "Sesiunea a expirat. Autentifică-te din nou.",
      401,
    );
  }

  // 5. Verificăm parola actuală.
  const isCurrentPasswordValid = await bcrypt.compare(
    currentPassword,
    account.password,
  );

  if (!isCurrentPasswordValid) {
    return null;
  }

  // 6. Nu permitem reutilizarea parolei actuale.
  const isSamePassword = await bcrypt.compare(newPassword, account.password);

  if (isSamePassword) {
    throw new ChangePasswordError(
      "Parola nouă trebuie să fie diferită de parola actuală.",
    );
  }

  // 7. Actualizăm parola și eliminăm obligația
  // de schimbare a unei eventuale parole temporare.
  account.password = newPassword;
  account.mustChangePassword = false;

  // 8. Middleware-ul Mongoose generează automat
  // hash-ul parolei și o nouă versiune a sesiunii.
  try {
    await account.save();
  } catch (error) {
    // Prevenim suprascrierea unei modificări concurente.
    if (error instanceof Error && error.name === "VersionError") {
      throw new ChangePasswordError(
        "Contul a fost modificat între timp. Reîncearcă.",
        409,
      );
    }

    throw error;
  }

  // 9. Reînnoim sesiunea curentă folosind versiunea
  // generată automat la salvarea parolei.
  let newSid: string | null = null;

  try {
    newSid = await renewSessionAfterPasswordChange(
      userId,
      currentSession,
      account.sessionVersion,
    );
  } catch {
    // Parola a fost deja salvată. Dacă reînnoirea eșuează,
    // utilizatorul va trebui să se autentifice din nou.
    console.error("Reînnoirea sesiunii după schimbarea parolei a eșuat.");
  }

  // 10. Înregistrăm schimbarea parolei în jurnalul de audit.
  // Autorul și contul vizat sunt același utilizator.
  await audit("ownPasswordChanged", userId, {
    user: userId,
  });

  // 11. Returnăm datele interne necesare actualizării cookie-ului.
  return {
    userId,
    newSid,
    expiresAt: currentSession.expiresAt,
    requiresReauthentication: newSid === null,
  };
}

// Gestionăm schimbarea parolei cu limitarea
// încercărilor nereușite pentru contul autentificat.
export async function changePassword(
  userId: string,
  currentSession: SessionGroup["active"][number],
  body: unknown,
) {
  // Executăm operația prin mecanismul de limitare.
  const { result, retryAfter } = await limitedPasswordChange(userId, () =>
    executePasswordChange(userId, currentSession, body),
  );

  // Contul a atins limita de încercări sau există
  // deja o verificare în desfășurare.
  if (retryAfter > 0) {
    throw new ChangePasswordError(
      "Prea multe încercări. Încearcă din nou mai târziu.",
      429,
      retryAfter,
    );
  }

  // Parola actuală este incorectă, dar utilizatorul
  // nu a atins încă limita de blocare.
  if (result === null) {
    throw new ChangePasswordError("Parola actuală este incorectă.", 400);
  }

  // Returnăm rezultatul operației către endpoint.
  return result;
}

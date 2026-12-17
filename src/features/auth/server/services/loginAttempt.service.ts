import "server-only";
import { createHmac, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { LOGIN_LIMITS as limits } from "../../constants/auth.constants";
import {
  changeAttempt,
  readBlocks,
  clearAccountBlock,
} from "../repositories/loginAttempt.repository";
import type { LoginAttempt } from "../models/loginAttempt.model";

type Scope = "account" | "ip" | "passwordChange";
type Action = "reserve" | "cancel" | "success" | "failure";

// Acceptăm o singură adresă, din antetul suprascris de proxy-ul configurat.
function clientIp(headers: Headers) {
  const header = process.env.LOGIN_TRUSTED_IP_HEADER;
  if (!header) return null;
  const value = headers.get(header)?.trim();
  if (!value || !isIP(value)) throw new Error("Adresa IP nu este disponibilă.");
  return isIP(value) === 6 ? new URL(`http://[${value}]`).hostname : value;
}

function counterKey(scope: Scope, value: string) {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET lipsește.");
  return createHmac("sha256", secret)
    .update(`login:${scope}:${value}`)
    .digest("hex");
}

export async function accountBlocks(names: string[]) {
  const keys = new Map(
    names.map((name) => [counterKey("account", name), name]),
  );
  const rows = await readBlocks([...keys.keys()]);
  return new Map(rows.map((row) => [keys.get(row._id)!, row.blockedUntil]));
}

export function unlockAccount(username: string) {
  return clearAccountBlock(counterKey("account", username));
}

// Verificăm expirarea în aplicație, chiar dacă MongoDB nu a eliminat încă documentul TTL.
function transition(
  state: LoginAttempt,
  now: number,
  scope: Scope,
  id: string,
  action: Action,
) {
  if (state.expiresAt.getTime() <= now) {
    state.failures = 0;
    state.blockedUntil = 0;
  }
  state.ipFailures = state.ipFailures.filter((until) => until > now);
  state.pending = state.pending.filter((item) => item.until > now);
  const seconds = (until: number) =>
    Math.max(0, Math.ceil((until - now) / 1000));

  // Rezervăm locul înainte de bcrypt. O cerere întreruptă nu blochează permanent contul.
  if (action === "reserve") {
    if (scope === "account" || scope === "passwordChange") {
      if (state.blockedUntil > now) return seconds(state.blockedUntil);
      if (state.pending.length) return 1;
    } else if (
      state.ipFailures.length + state.pending.length >=
      limits.ipFailures
    ) {
      return state.pending.length ? 1 : seconds(Math.min(...state.ipFailures));
    }
    const until = now + limits.reservation * 1000;
    state.pending.push({ id, until });
    state.expiresAt = new Date(Math.max(state.expiresAt.getTime(), until));
    return 0;
  }

  // Numai cererea care a rezervat locul poate înregistra rezultatul.
  if (!state.pending.some((item) => item.id === id)) return 1;
  state.pending = state.pending.filter((item) => item.id !== id);
  if (scope === "ip") {
    if (action === "failure")
      state.ipFailures.push(now + limits.ipWindow * 1000);
    state.expiresAt = new Date(
      Math.max(0, ...state.ipFailures, ...state.pending.map((p) => p.until)),
    );
    return state.ipFailures.length >= limits.ipFailures
      ? seconds(Math.min(...state.ipFailures))
      : 0;
  }

  // Succesul resetează numai contul. Eșecurile altor utilizatori de la același IP rămân.
  if (action === "success" || (action === "cancel" && !state.failures)) {
    state.expiresAt = new Date(0);
  }
  if (action !== "failure") return 0;
  state.failures++;
  state.expiresAt = new Date(now + limits.resetAfter * 1000);
  const index = Math.min(
    state.failures - limits.firstBlock,
    limits.accountBlocks.length - 1,
  );
  const delay = limits.accountBlocks[index] ?? 0;
  state.blockedUntil = now + delay * 1000;
  return delay;
}

export async function limitedLogin<T>(
  username: string,
  headers: Headers,
  authenticate: () => Promise<T | null>,
) {
  const id = randomUUID();
  const ip = clientIp(headers);
  const reserved: Scope[] = [];
  const update = (scope: Scope, action: Action) =>
    changeAttempt(
      counterKey(scope, scope === "ip" ? ip! : username),
      (state, now) => transition(state, now, scope, id, action),
    );

  // Verificăm IP-ul înaintea contului pentru a limita și încercările cu nume diferite.
  try {
    const scopes: Scope[] = ip ? ["ip", "account"] : ["account"];
    for (const scope of scopes) {
      const retryAfter = await update(scope, "reserve");
      if (retryAfter) return { user: null, retryAfter };
      reserved.push(scope);
    }
    const user = await authenticate();
    const waits = await Promise.all(
      reserved
        .splice(0)
        .map((scope) => update(scope, user ? "success" : "failure")),
    );
    return { user, retryAfter: Math.max(...waits) };
  } finally {
    // O blocare sau o eroare internă nu reprezintă o parolă greșită.
    await Promise.all(reserved.map((scope) => update(scope, "cancel")));
  }
}

// Limităm încercările de schimbare a parolei independent
// de autentificare și de adresa IP.
export async function limitedPasswordChange<T>(
  userId: string,
  execute: () => Promise<T | null>,
) {
  const id = randomUUID();

  // Generăm un contor dedicat utilizatorului autentificat.
  const key = counterKey("passwordChange", userId);

  // Reutilizăm algoritmul existent de blocare progresivă.
  const update = (action: Action) =>
    changeAttempt(key, (state, now) =>
      transition(state, now, "passwordChange", id, action),
    );

  // Rezervăm încercarea înainte de verificarea parolei.
  const retryAfter = await update("reserve");

  if (retryAfter) {
    return {
      result: null,
      retryAfter,
    };
  }

  let result: T | null;

  try {
    result = await execute();
  } catch (error) {
    // Erorile de validare și cele interne nu reprezintă
    // încercări greșite de introducere a parolei actuale.
    await update("cancel");
    throw error;
  }

  // Valoarea null indică exclusiv o parolă actuală incorectă.
  if (result === null) {
    const wait = await update("failure");

    return {
      result: null,
      retryAfter: wait,
    };
  }

  // Parola a fost deja schimbată. O eventuală eroare
  // la resetarea contorului nu anulează operația reușită.
  try {
    await update("success");
  } catch {
    console.error("Resetarea contorului de schimbare a parolei a eșuat.");
  }

  return {
    result,
    retryAfter: 0,
  };
}

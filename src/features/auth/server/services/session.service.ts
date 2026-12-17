import "server-only";
import { randomUUID } from "node:crypto";
import { SESSION } from "../../constants/session.constants";
import type { SessionInfo, SessionRow } from "../../types/session.type";
import type { SessionGroup } from "../models/session.model";
import {
  findSessions,
  insertSession,
  rotateSession,
} from "../repositories/session.repository";
import { getSessionAccounts } from "@/features/users/server/repositories/usersRepo";

// Extragem tipul unei sesiuni individuale din modelul persistent.
type InternalSessionInfo = SessionGroup["active"][number];

// Eticheta dispozitivului este orientativă. Nu salvăm antetul complet.
function deviceLabel(agent: string) {
  const browser = /Edg/.test(agent)
    ? "Edge"
    : /Firefox|FxiOS/.test(agent)
      ? "Firefox"
      : /Chrome|CriOS/.test(agent)
        ? "Chrome"
        : /Safari/.test(agent)
          ? "Safari"
          : "Browser";
  const os = /Android/.test(agent)
    ? "Android"
    : /iPhone|iPad/.test(agent)
      ? "iOS"
      : /Windows/.test(agent)
        ? "Windows"
        : /Macintosh/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  return [browser, os].filter(Boolean).join(" · ");
}

export async function openSession(
  userId: string,
  version: string,
  agent: string,
) {
  const now = Date.now();
  const entry = {
    sid: randomUUID(),
    version,
    device: deviceLabel(agent),
    createdAt: now,
    lastActivityAt: now,
    expiresAt: now + SESSION.lifetime,
  };
  await insertSession(userId, entry);
  return entry;
}

// Reînnoim sesiunea curentă după schimbarea parolei,
// păstrând durata maximă inițială de autentificare.
export async function renewSessionAfterPasswordChange(
  userId: string,
  currentSession: InternalSessionInfo,
  newVersion: string,
): Promise<string | null> {
  const newSid = randomUUID();

  // Actualizăm sesiunea numai dacă aceasta este încă activă.
  const renewed = await rotateSession(
    userId,
    currentSession.sid,
    newSid,
    currentSession.version,
    newVersion,
  );

  // O sesiune revocată sau expirată nu poate fi reactivată.
  if (!renewed) return null;

  // Returnăm identificatorul necesar generării noului JWT.
  return newSid;
}

export function isActive(item: SessionInfo, now: number) {
  return item.expiresAt > now && item.lastActivityAt + SESSION.idle > now;
}

// Expunem doar informațiile necesare interfeței, fără versiunea parolei sau JWT.
export async function listSessions(currentSid: string): Promise<SessionRow[]> {
  const groups = await findSessions();
  const accounts = await getSessionAccounts(groups.map((group) => group._id));
  const byId = new Map(accounts.map((account) => [account.id, account]));
  const now = Date.now();
  const rows: SessionRow[] = [];
  for (const group of groups) {
    const account = byId.get(group._id);
    if (!account) continue;
    for (const { version, ...item } of group.active) {
      if (version !== (account.sessionVersion ?? "") || !isActive(item, now))
        continue;
      rows.push({
        ...item,
        userId: group._id,
        name: account.name,
        current: item.sid === currentSid,
      });
    }
  }
  return rows.sort((a, b) => b.lastActivityAt - a.lastActivityAt);
}

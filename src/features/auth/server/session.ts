import "server-only";
import { getUserEffectivePermissions } from "@/features/permissions/server/permissionPackages";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { sessionCookie, verifyToken } from "@/infrastructure/auth/auth";
import connectDB from "@/infrastructure/database/mongo";
import { getSessionAccounts } from "@/features/users/server/repositories/usersRepo";
import { findSessions } from "./repositories/session.repository";
import { isActive } from "./services/session.service";
import type { SessionUser } from "../types/loginData.type";

export async function sessionUser(
  account: Omit<SessionUser, "rights">,
): Promise<SessionUser> {
  const { id, name, username, role, createdBy } = account;

  return {
    id,
    name,
    username,
    employeeId: account.employeeId ?? null,
    role,
    createdBy,
    rights: await getUserEffectivePermissions(account),
  };
}

export async function sessionClaims() {
  const token = (await cookies()).get(sessionCookie.name)?.value;
  if (!token) return null;
  return verifyToken(token);
}

// Toate rutele protejate verifică atât tokenul, cât și starea din baza de date.
export async function currentSession() {
  const claims = await sessionClaims();
  if (!claims) return null;

  await connectDB();
  const [[user], [group]] = await Promise.all([
    getSessionAccounts([claims.id]),
    findSessions(claims.id),
  ]);
  const item = group?.active.find((entry) => entry.sid === claims.sid);
  if (
    !user ||
    !item ||
    item.version !== (user.sessionVersion ?? "") ||
    !isActive(item, Date.now())
  ) {
    return null;
  }
  return { user: await sessionUser(user), item };
}

export async function currentUser(): Promise<SessionUser | null> {
  return (await currentSession())?.user ?? null;
}

export async function requireSession(role?: "admin") {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ success: false, data: null }, { status: 401 });
  }
  if (role && user.role !== role) {
    return NextResponse.json({ success: false, data: null }, { status: 403 });
  }
  return user;
}

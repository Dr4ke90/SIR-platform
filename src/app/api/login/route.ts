import { audit } from "@/features/audit/server/audit";
import { openSession } from "@/features/auth/server/services/session.service";
import { limitedLogin } from "@/features/auth/server/services/loginAttempt.service";
import { NextResponse } from "next/server";
import connectDB from "@/infrastructure/database/mongo";
import { sessionCookie, signToken } from "@/infrastructure/auth/auth";
import { sessionUser } from "@/features/auth/server/session";
import { AccountError, completeLogin, loginUser } from "@/features/users/server/services/usersService";

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  if (
    !body || typeof body !== "object" ||
    !("username" in body) || typeof body.username !== "string" || !body.username.trim() ||
    !("password" in body) || typeof body.password !== "string" || !body.password
  ) {
    return NextResponse.json({ success: false, error: "Date invalide" }, { status: 400 });
  }

  // Aplicăm aceleași limite inclusiv pentru utilizatorii inexistenți.
  const { username, password } = body;
  let result;
  let attempted = false;
  let target: string | undefined;
  try {
    await connectDB();
    result = await limitedLogin(username, request.headers, () => {
      attempted = true;
      return loginUser(username, password, id => { target = id; });
    });
  } catch {
    // Dacă verificarea nu este disponibilă, nu emitem o sesiune.
    return NextResponse.json({ success: false, error: "Serviciu indisponibil" }, { status: 503 });
  }

  const { user, retryAfter } = result;
  // Nu multiplicăm evenimentele la cererile respinse în timpul unei blocări.
  if (attempted && !user) await audit(retryAfter ? "limited" : "failed", undefined, { user: target });
  if (retryAfter) {
    return NextResponse.json(
      { success: false, error: "Prea multe încercări.", retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
    );
  }
  if (!user) {
    return NextResponse.json({ success: false, error: "Login invalid" }, { status: 401 });
  }

  try {
    const next = "newPassword" in body ? body.newPassword : undefined;
    if (!await completeLogin(user, next)) {
      return NextResponse.json({ success: false, error: "Login invalid" }, { status: 401 });
    }
  } catch (error) {
    if (error instanceof AccountError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return NextResponse.json({ success: false, error: "Serviciu indisponibil" }, { status: 503 });
  }

  // Emitem cookie-ul numai după înregistrarea sesiunii.
  const session = await openSession(user.id, user.sessionVersion ?? "", request.headers.get("user-agent") ?? "");
  const token = await signToken({ id: user.id, sid: session.sid });
  const response = NextResponse.json({ success: true, data: await sessionUser(user) });
  response.cookies.set({ ...sessionCookie, value: token });
  await audit("login", user.id, { user: user.id });
  return response;
}

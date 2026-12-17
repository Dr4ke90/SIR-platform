import { audit } from "@/features/audit/server/audit";
import { NextResponse } from "next/server";
import { sessionClaims } from "@/features/auth/server/session";
import connectDB from "@/infrastructure/database/mongo";
import { removeSessions } from "@/features/auth/server/repositories/session.repository";
import { sessionCookie } from "@/infrastructure/auth/auth";

export async function POST() {
  // Revocăm accesul pe server înainte de ștergerea cookie-ului.
  const claims = await sessionClaims();
  if (claims) {
    await connectDB();
    const result = await removeSessions(claims.id, { sid: claims.sid });
    if ("modifiedCount" in result && result.modifiedCount) await audit("logout", claims.id, { user: claims.id });
  }
  const response = NextResponse.json({ success: true });
  response.cookies.set({ ...sessionCookie, value: "", maxAge: 0, expires: new Date(0) });
  return response;
}

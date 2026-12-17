import "server-only";
import { SESSION } from "@/features/auth/constants/session.constants";
import { SignJWT, jwtVerify } from "jose";

export const sessionCookie = {
  name: "session",
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
  maxAge: SESSION.lifetime / 1000,
} as const;

function signingKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");
  return new TextEncoder().encode(secret);
}

// Generăm tokenul JWT pentru o sesiune nouă sau reînnoită.
export function signToken({
  id,
  sid,
  expiresAt,
}: {
  id: string;
  sid: string;
  expiresAt?: number;
}) {
  const now = Math.floor(Date.now() / 1000);

  // Limităm expirarea tokenului la durata maximă permisă
  // și la termenul de expirare al sesiunii existente.
  const expiration =
    expiresAt !== undefined
      ? Math.min(Math.floor(expiresAt / 1000), now + sessionCookie.maxAge)
      : now + sessionCookie.maxAge;

  return new SignJWT({ id, sid })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime(expiration)
    .sign(signingKey());
}

export async function verifyToken(token: string) {
  const key = signingKey();
  try {
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
      requiredClaims: ["exp", "iat"],
      maxTokenAge: sessionCookie.maxAge,
    });
    const { id, sid } = payload;
    return typeof id === "string" && id.trim() && typeof sid === "string" && sid
      ? { id, sid }
      : null;
  } catch {
    return null;
  }
}

import { NextResponse } from "next/server";
import { requireSession } from "@/features/auth/server/session";

export async function GET() {
  const user = await requireSession();
  if (user instanceof Response) return user;
  return NextResponse.json({ success: true, data: user });
}

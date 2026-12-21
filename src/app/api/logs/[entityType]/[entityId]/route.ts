import { NextRequest, NextResponse } from "next/server";

import { requireSession } from "@/features/auth/server/session";

import { forbidden } from "@/features/permissions/server/requirePermission";

import { validateChangeLogParams } from "@/features/logs/server/utils/validateChangeLogParams";

import { canViewChangeLogs } from "@/features/logs/server/permissions/changeLogPermissions";

import { getChangeLogs } from "@/features/logs/server/service/changeLogService";

import type { GetChangeLogsParams } from "@/features/logs/types/changeLog.type";

// Parametrii dinamici ai endpoint-ului.
type RouteParams = {
  params: Promise<{
    entityType: string;
    entityId: string;
  }>;
};

// Returnează istoricul modificărilor unei entități.
export async function GET(
  req: NextRequest,
  { params }: RouteParams,
) {
  try {
    // Verificăm autentificarea utilizatorului.
    const sessionUser = await requireSession();

    if (sessionUser instanceof Response) return sessionUser;

    // Extragem parametrii dinamici din adresă.
    const { entityType, entityId } = await params;

    let validatedParams: GetChangeLogsParams;

    // Validăm entitatea, identificatorul și paginarea.
    try {
      validatedParams = validateChangeLogParams(
        entityType,
        entityId,
        req.nextUrl.searchParams,
      );
    } catch (error) {
      if (error instanceof RangeError) {
        return NextResponse.json(
          { error: error.message },
          { status: 400 },
        );
      }

      throw error;
    }

    // Verificăm dreptul de acces la istoricul entității.
    const allowed = await canViewChangeLogs(
      sessionUser,
      validatedParams.entityType,
      validatedParams.entityId,
    );

    if (!allowed) return forbidden();

    // Citim istoricul modificărilor.
    const logs = await getChangeLogs(validatedParams);

    // Returnăm rezultatul fără stocare în cache-ul HTTP.
    return NextResponse.json(
      { data: logs },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      },
    );
  } catch {
    // Evităm expunerea informațiilor interne ale serverului.
    return NextResponse.json(
      {
        error: "Istoricul modificărilor nu a putut fi încărcat.",
      },
      { status: 500 },
    );
  }
}
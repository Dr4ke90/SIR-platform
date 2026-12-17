import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as employeeSerevice from "@/features/employees/server/services/employeeService";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("employees", "view");
  if (sessionUser instanceof Response) return sessionUser;

  const { id } = await params;

  const employee = await employeeSerevice.readEmployeeById(id);

  if (!employee)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: employee });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const sessionUser = await requirePermission("employees", "edit");
  if (sessionUser instanceof Response) return sessionUser;

  const body = await req.json();
  const { id } = await params;

  const updated = await employeeSerevice.updateEmployee(id, body);

  if (!updated)
    return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ data: updated });
}

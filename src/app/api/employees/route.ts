import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as employeeService from "@/features/employees/server/services/employeeService";

export async function GET(req: NextRequest) {
  const sessionUser = await requirePermission("employees", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const employees = await employeeService.readAllEmployees();

    return NextResponse.json({ data: employees });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch employees" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("employees", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    const newEmployee = await employeeService.addEmployee(body);

    return NextResponse.json({ data: newEmployee });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new employee" },
      { status: 500 },
    );
  }
}

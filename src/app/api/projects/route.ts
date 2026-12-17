import { can } from "@/features/permissions/policy";
import { requirePermission } from "@/features/permissions/server/requirePermission";
import { NextRequest, NextResponse } from "next/server";
import * as projectService from "@/features/projects/server/services/projectService";

export async function GET(req: NextRequest) {
  const sessionUser = await requirePermission("projects", "view");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const projects = await projectService.readAllProjects();

    const data = can(sessionUser, "employees") ? projects : projects.map((row) => ({ ...row, teamMembers: [] }));
    return NextResponse.json({ data });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to fetch projects" },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  const sessionUser = await requirePermission("projects", "create");
  if (sessionUser instanceof Response) return sessionUser;

  try {
    const body = await req.json();

    const newProject = await projectService.addProject(body);

    return NextResponse.json({ data: newProject });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create new project" },
      { status: 500 },
    );
  }
}

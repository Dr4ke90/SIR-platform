import { can } from "@/features/permissions/policy";
import { requireSession } from "@/features/auth/server/session";
import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs/promises";

const allowedTemplates = ["requirement", "handover", "return"];

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ fileName: string }> },
) {
  const sessionUser = await requireSession();
  if (sessionUser instanceof Response) return sessionUser;

  const { fileName } = await params;

  if (!allowedTemplates.includes(fileName)) {
    return new NextResponse("Template not found or access denied", {
      status: 404,
    });
  }

  const resource = fileName === "requirement" ? "requirements" : fileName === "handover" ? "handovers" : "returns";
  if (!can(sessionUser, resource, "export")) return new Response(null, { status: 403 });

  try {
    const filePath = path.join(process.cwd(), "public", "templates", fileName);

    const fileBuffer = await fs.readFile(`${filePath}.docx`);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${fileName}.docx"`,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      },
    });
  } catch (error) {
    console.error(`Error reading file ${fileName}:`, error);
    return new NextResponse("Error reading file on server", { status: 500 });
  }
}

import { readFile } from "node:fs/promises";
import path from "node:path";
import { requirePermission } from "@/features/permissions/server/requirePermission";

// Păstrăm URL-urile vechi pentru PDF-uri, dar verificăm dreptul înainte de citire.
export async function GET(_request: Request, { params }: { params: Promise<{ parts: string[] }> }) {
  const { parts } = await params;
  const [folder, year, file] = parts;
  if (parts.length !== 3 || !["entries", "necesar"].includes(folder) ||
      !/^\d{4}$/.test(year) || !/^[\p{L}\p{N}_ .-]+\.pdf$/iu.test(file)) {
    return new Response(null, { status: 404 });
  }
  const actor = await requirePermission(folder === "entries" ? "entries" : "requirements", "view");
  if (actor instanceof Response) return actor;
  try {
    const data = await readFile(path.join(process.cwd(), "public", "uploads", folder, year, file));
    return new Response(new Uint8Array(data), {
      headers: { "Content-Type": "application/pdf", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
}

import { AccountError } from "./services/usersService";

// Nu trimitem erori brute de validare sau de bază de date către client.
export async function accountResponse(work: () => Promise<unknown>, status = 200) {
  try {
    return Response.json({ data: await work() }, { status, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (error instanceof AccountError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof Error && "code" in error && error.code === 11000) {
      return Response.json({ error: "Numele de utilizator sau ID-ul există deja." }, { status: 409 });
    }
    if (error instanceof Error && error.name === "VersionError") {
      return Response.json({ error: "Contul a fost modificat. Reîncarcă pagina." }, { status: 409 });
    }
    return Response.json({ error: "Operația nu a putut fi efectuată." }, { status: 500 });
  }
}

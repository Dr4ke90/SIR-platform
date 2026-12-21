// Transformăm valorile din istoricul modificărilor
// într-un format ușor de citit în interfață.
export function formatChangeLogValue(value: unknown): string {
  // Tratăm valorile inexistente.
  if (value === null || value === undefined) {
    return "—";
  }

  // Tratăm textele goale.
  if (typeof value === "string") {
    return value.trim() === "" ? "—" : value;
  }

  // Afișăm valorile booleene în limba română.
  if (typeof value === "boolean") {
    return value ? "Da" : "Nu";
  }

  // Formatăm valorile numerice conform convențiilor românești.
  if (typeof value === "number") {
    return Number.isFinite(value)
      ? value.toLocaleString("ro-RO", {
          maximumFractionDigits: 20,
        })
      : "—";
  }

  // Formatăm obiectele de tip Date.
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "—" : value.toLocaleString("ro-RO");
  }

  // Formatăm listele de valori.
  if (Array.isArray(value)) {
    if (value.length === 0) return "—";

    return value.map(formatChangeLogValue).join(", ");
  }

  // Evităm afișarea obiectelor complexe în format brut.
  return "Valoare complexă";
}

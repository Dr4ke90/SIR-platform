// Neutralizăm caracterele speciale din expresiile regulate,
// astfel încât textul introdus să fie interpretat literal.
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
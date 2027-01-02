import type { UserProfile } from "../types/user.type";

// Construim profilul utilizatorului fără datele de autentificare.
export function userFactory(values: FormData): UserProfile {
  return {
    name: String(values.get("name") ?? "").trim(),
    username: String(values.get("username") ?? "").trim(),
    role: String(values.get("role") ?? "user"),

    // Permitem eliminarea explicită a asocierii.
    employeeId: String(values.get("employeeId") ?? "").trim() || null,
  };
}

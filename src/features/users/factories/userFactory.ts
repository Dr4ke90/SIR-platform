import type { UserProfile } from "../types/user.type";

// Editarea profilului nu include datele de autentificare.
export function userFactory(values: FormData): UserProfile {
  return {
    name: String(values.get("name") ?? "").trim(),
    username: String(values.get("username") ?? "").trim(),
    role: String(values.get("role") ?? "user"),
  };
}

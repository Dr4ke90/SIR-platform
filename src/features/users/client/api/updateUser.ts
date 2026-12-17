import axios from "axios";
import type { UserChange } from "../../types/user.type";

export async function updateUser(id: string, payload: UserChange) {
  const base = process.env.NEXT_PUBLIC_API_USERS ?? "/api/users";
  await axios.put(`${base}/${encodeURIComponent(id)}`, payload);
}

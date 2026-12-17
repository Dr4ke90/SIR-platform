import axios from "axios";
import type { UserProfile, CredentialsInput } from "../../types/user.type";

export async function addUser(payload: UserProfile & CredentialsInput) {
  await axios.post(process.env.NEXT_PUBLIC_API_USERS ?? "/api/users", payload);
}

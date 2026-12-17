import axios from "axios";
import type { SessionUser } from "@/features/auth/types/loginData.type";

export async function fetchCurrentUser(): Promise<SessionUser | null> {
  const response = await axios.get<{ data: SessionUser | null }>(
    `${process.env.NEXT_PUBLIC_API_CURRENT_USER}`,
    { validateStatus: (status) => status === 200 || status === 401 },
  );
  return response.status === 401 ? null : response.data.data;
}

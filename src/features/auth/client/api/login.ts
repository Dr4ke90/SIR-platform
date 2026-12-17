import axios from "axios";
import type { LoginDataType, SessionUser } from "@/features/auth/types/loginData.type";

export const loginUser = async (credentials: LoginDataType): Promise<SessionUser> => {
  const { data } = await axios.post<{ success: boolean; data: SessionUser; error?: string }>(
    `${process.env.NEXT_PUBLIC_API_LOGIN}`,
    credentials,
  );
  if (!data.success) throw new Error(data.error);
  return data.data;
};

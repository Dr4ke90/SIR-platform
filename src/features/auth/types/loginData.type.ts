import type { User } from "@/features/users/types/user.type";

// Informațiile utilizatorului autentificat disponibile în aplicație.
export type SessionUser = Pick<
  User,
  "id" | "name" | "username" | "employeeId" | "role" | "createdBy"
> & {
  rights: import("@/features/permissions/policy").Permission[];
};

export interface LoginDataType {
  username: string;
  password: string;
  newPassword?: string;
}

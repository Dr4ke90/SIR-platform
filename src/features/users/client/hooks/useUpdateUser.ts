import { useQueryClient } from "@tanstack/react-query";
import { updateUser } from "../api/updateUser";

export function useUpdateUser() {
  const cache = useQueryClient();
  return async (...input: Parameters<typeof updateUser>) => {
    await updateUser(...input);
    await Promise.all(["users", "sessions", "authUser"].map((key) =>
      cache.invalidateQueries({ queryKey: [key] })));
  };
}

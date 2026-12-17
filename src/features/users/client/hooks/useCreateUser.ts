import { useQueryClient } from "@tanstack/react-query";
import { addUser } from "../api/addUser";

// Parola nu intră în cache-ul de interogări sau în istoricul mutațiilor.
export function useCreateUser() {
  const cache = useQueryClient();
  return async (input: Parameters<typeof addUser>[0]) => {
    await addUser(input);
    await cache.invalidateQueries({ queryKey: ["users"] });
  };
}

import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { needsDirectory } from "@/features/permissions/policy";
import { fetchUsers } from "@/features/users/client/api/fetchAllUsers";
import { User } from "@/features/users/types/user.type";
import { useQuery } from "@tanstack/react-query";

export const useUsers = (refetchInterval: number | false = false) => {
  const { user } = useUser();
  const { data, isLoading, isError } = useQuery<User[]>({
    queryKey: ["users"],
    enabled: needsDirectory(user),
    queryFn: fetchUsers,
    refetchInterval,
    refetchOnWindowFocus: false,
    retry: 1,
    staleTime: 1000 * 60 * 5,
  });

  return { data, isLoading, isError };
};

"use client";

import { SessionMonitor } from "../components/SessionMonitor";
import { createContext, ReactNode, useContext, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchCurrentUser } from "@/features/auth/client/api/fetchCurrentUser";
import { loginUser } from "@/features/auth/client/api/login";
import { logoutUser } from "@/features/auth/client/api/logout";
import type { LoginDataType, SessionUser } from "@/features/auth/types/loginData.type";

export interface UserContextType {
  user: SessionUser | null;
  authChecked: boolean;
  login: (data: LoginDataType) => Promise<SessionUser>;
  isLoginLoading: boolean;
  logout: () => void;
  logoutFailed: boolean;
  isLoggingOut: boolean;
}

export const AuthContext = createContext<UserContextType | undefined>(
  undefined,
);

export function AuthProvider({ children }: { readonly children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data: user, isLoading: isFetchingUser } = useQuery({
    queryKey: ["authUser"],
    queryFn: fetchCurrentUser,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const { mutateAsync, reset, isPending: isLoginLoading } = useMutation({
    mutationFn: loginUser,
    gcTime: 0,
    onSuccess: async (newUser) => {
      await queryClient.cancelQueries();
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "authUser" });
      queryClient.setQueryData(["authUser"], newUser);
    },
  });

  const logout = useMutation({
    mutationFn: logoutUser,
    onSuccess: async () => {
      await queryClient.cancelQueries();
      queryClient.setQueryData(["authUser"], null);
      window.location.replace("/login");
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "authUser" });
    },
  });

  const value = useMemo(() => {
    return {
      user: user ?? null,
      authChecked: !isFetchingUser,
      login: async (data: LoginDataType) => {
        try {
          return await mutateAsync(data);
        } finally {
          reset();
        }
      },
      isLoginLoading,
      logout: logout.mutate,
      logoutFailed: logout.isError,
      isLoggingOut: logout.isPending,
    };
  }, [isFetchingUser, user, mutateAsync, reset, isLoginLoading, logout.mutate, logout.isError, logout.isPending]);

  return (
    <AuthContext.Provider value={value}>
      {user && <SessionMonitor key={user.id} userId={user.id} rights={user.rights} logout={logout.mutate} />}
      {children}
    </AuthContext.Provider>
  );
}

export const useUser = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useUser must be used within AuthProvider");
  return context;
};

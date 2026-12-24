"use client";

import { useCallback } from "react";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, type Action, type Resource } from "../policy";

// Modulele verifică drepturile sesiunii fără să solicite catalogul administrativ.
export function usePermissions() {
  const { user } = useUser();
  return useCallback(
    (resource: Resource, action: Action = "view") =>
      can(user, resource, action),
    [user],
  );
}

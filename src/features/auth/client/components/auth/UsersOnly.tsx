"use client";

import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Loader from "@/shared/components/ui/Loader";

const UserOnly = ({ children }: { readonly children: React.ReactNode }) => {
  const { user, authChecked } = useUser();
  const router = useRouter();

  useEffect(() => {
    if (authChecked && !user) {
      router.replace("/login");
    }
  }, [user, authChecked, router]);

  if (!authChecked) {
    return <Loader />;
  }

  if (!user) return null;

  return <>{children}</>;
};

export default UserOnly;

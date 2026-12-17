"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Loader from "@/shared/components/ui/Loader";
import { useUser } from "@/features/auth/client/contexts/AuthContext";

const GuestOnly = ({ children }: { readonly children: React.ReactNode }) => {
  const { user, authChecked } = useUser();

  const router = useRouter();

  useEffect(() => {
    if (authChecked && user !== null) {
      router.replace("/");
    }
  }, [user, authChecked, router]);

  if (!authChecked || user) {
    return <Loader />;
  }

  return <>{children}</>;
};

export default GuestOnly;

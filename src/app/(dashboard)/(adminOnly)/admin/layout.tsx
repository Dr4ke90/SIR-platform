import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import AdminSidebar from "./AdminSidebar";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  // Verificăm accesul la întregul modul inclusiv la deschiderea directă a unei secțiuni.
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect("/");

  return (
    <div className="flex min-h-[calc(100dvh-82px)]">
      <AdminSidebar />
      <div className="min-w-0 flex-1 p-2">{children}</div>
    </div>
  );
}

import type { ReactNode } from "react";
import { cache } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import { firstSection } from "@/config/navigation/navigation.utils";
import type { ModuleId } from "@/config/navigation/navigation.types";
import ModuleNavigation from "../client/components/layout/ModuleNavigation";

// Layout-ul și pagina de intrare verifică independent accesul în aceeași cerere.
const destination = cache(async (id: ModuleId) => {
  const user = await currentUser();
  if (!user) redirect("/login");
  const section = firstSection(user, id);
  if (!section) redirect("/");
  return section.path;
});

export function moduleLayout(id: ModuleId) {
  return async function ProtectedLayout({ children }: { children: ReactNode }) {
    await destination(id);
    return <ModuleNavigation id={id}>{children}</ModuleNavigation>;
  };
}

export function moduleIndex(id: ModuleId) {
  return async function ModuleIndex() {
    redirect(await destination(id));
  };
}

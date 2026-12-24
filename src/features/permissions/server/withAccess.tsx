import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import { can, type Resource } from "../policy";

// Verificăm accesul pe server inclusiv la deschiderea directă a unei adrese.
export function withAccess<T extends object>(
  resource: Resource,
  Page: (props: T) => ReactNode,
) {
  return async function ProtectedPage(props: T) {
    const user = await currentUser();
    if (!user) redirect("/login");
    if (!can(user, resource)) redirect("/");
    return <Page {...props} />;
  };
}

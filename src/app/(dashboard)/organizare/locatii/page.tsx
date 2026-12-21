import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import MainLocationsTable from "@/features/locations/client/components/MainLocationsTable";

export default async function Page() {
  if ((await currentUser())?.role !== "admin") redirect("/");
  return <MainLocationsTable />;
}

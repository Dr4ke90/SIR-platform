import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import MainStockroomsTable from "@/features/stockrooms/client/components/MainStockroomsTable";

export default async function Page() {
  if ((await currentUser())?.role !== "admin") redirect("/");
  return <MainStockroomsTable />;
}

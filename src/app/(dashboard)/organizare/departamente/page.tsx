import { redirect } from "next/navigation";
import { currentUser } from "@/features/auth/server/session";
import MainDepartmentsTable from "@/features/departments/client/components/tables/MainDepartmentsTable";

export default async function Page() {
  if ((await currentUser())?.role !== "admin") redirect("/");
  return <MainDepartmentsTable />;
}

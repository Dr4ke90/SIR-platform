import axios from "axios";
import type { Department } from "@/features/departments/types/department.type";

// Creează un departament și returnează entitatea salvată.
export async function postDepartment(
  payload: Pick<Department, "name">,
): Promise<Department> {
  const { data } = await axios.post<{
    success: boolean;
    data: Department;
  }>("/api/departments", payload);

  return data.data;
}

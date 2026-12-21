import axios from "axios";
import type { Department } from "../../types/department.type";

export async function fetchAllDepartments() {
  const { data } = await axios.get<{data: Department[]}>("/api/departments");
  return data.data;
}

import axios from "axios";

export async function updateDepartment({ id, payload }: { id: string; payload: {name: string} }) {
  await axios.put("/api/departments/" + encodeURIComponent(id), payload);
}

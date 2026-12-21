import axios from "axios";

export async function updateLocation({ id, payload }: { id: string; payload: {name: string} }) {
  await axios.put("/api/locations/" + encodeURIComponent(id), payload);
}

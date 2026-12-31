// Normalizăm identificatorii istorici ai echipamentelor
// la formatul standard XXX0000.
export function normalizeLegacyEquipmentId(value: unknown): string {
  // Respingem identificatorii care nu sunt texte.
  if (typeof value !== "string") {
    throw new Error("Identificatorul echipamentului este invalid.");
  }

  // Eliminăm spațiile exterioare și uniformizăm prefixul.
  const id = value.trim().toUpperCase();

  // Separăm prefixul de trei litere de partea numerică.
  const match = /^([A-Z]{3})(\d+)$/.exec(id);

  if (!match) {
    throw new Error(`Format invalid pentru echipamentul ${id}.`);
  }

  const [, prefix, digits] = match;

  // Eliminăm zerourile suplimentare din identificatorii istorici.
  const numericPart = digits.replace(/^0+/, "");

  // Prevenim identificatorii nuli și trunchierea numerelor.
  if (!numericPart || numericPart.length > 4) {
    throw new Error(`Număr de inventar invalid pentru ${id}.`);
  }

  // Reconstruim identificatorul cu exact patru cifre.
  return `${prefix}${numericPart.padStart(4, "0")}`;
}

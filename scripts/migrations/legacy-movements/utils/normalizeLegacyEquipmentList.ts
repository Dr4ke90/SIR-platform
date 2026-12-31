import { normalizeLegacyEquipmentId } from "./normalizeLegacyEquipmentId";

// Normalizăm lista echipamentelor unui proces-verbal istoric.
// Identificatorul confirmat provine din verificarea referințelor pvRef.
export function normalizeLegacyEquipmentList(
  documentId: string,
  eqList: unknown,
  confirmedDuplicateId?: string,
): string[] {
  // Verificăm existența unei liste valide.
  if (!Array.isArray(eqList)) {
    throw new Error(`Lista echipamentelor este invalidă pentru ${documentId}.`);
  }

  // Documentele fără echipamente trebuie excluse înainte de conversie.
  if (eqList.length === 0) {
    throw new Error(`Procesul-verbal ${documentId} nu conține echipamente.`);
  }

  // Normalizăm identificatorii fără modificarea listei originale.
  const normalizedIds = eqList.map((value) =>
    normalizeLegacyEquipmentId(value),
  );

  // Identificăm duplicatele apărute înainte sau după normalizare.
  const uniqueIds = new Set(normalizedIds);

  // Returnăm lista dacă toate echipamentele sunt distincte.
  if (uniqueIds.size === normalizedIds.length) {
    return normalizedIds;
  }

  // Acceptăm exclusiv excepția istorică verificată pentru R0088.
  const isConfirmedDuplicate =
    documentId === "R0088" &&
    normalizedIds.length === 2 &&
    uniqueIds.size === 1 &&
    eqList[0] === eqList[1] &&
    confirmedDuplicateId !== undefined &&
    normalizedIds[0] === confirmedDuplicateId;

  if (isConfirmedDuplicate) {
    return [...uniqueIds];
  }

  // Oprim conversia pentru orice alt duplicat neconfirmat.
  throw new Error(
    `Procesul-verbal ${documentId} conține echipamente duplicate.`,
  );
}

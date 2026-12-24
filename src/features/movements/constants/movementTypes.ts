// Configurația centralizată a tipurilor de mișcări.
// Fiecare operațiune are propriul prefix de numerotare.
export const MOVEMENT_TYPES = {
  handover: {
    label: "Predare echipamente",
    shortLabel: "Predare",
    prefix: "P",
    title: "Creează proces-verbal de predare",
  },

  return: {
    label: "Retur echipamente",
    shortLabel: "Retur",
    prefix: "R",
    title: "Creează proces-verbal de retur",
  },

  employeeTransfer: {
    label: "Transfer între angajați",
    shortLabel: "Transfer angajați",
    prefix: "TA",
    title: "Creează proces-verbal de transfer între angajați",
  },

  stockroomTransfer: {
    label: "Transfer între gestiuni",
    shortLabel: "Transfer gestiuni",
    prefix: "TG",
    title: "Creează proces-verbal de transfer între gestiuni",
  },

  locationTransfer: {
    label: "Transfer între locații",
    shortLabel: "Transfer locații",
    prefix: "TL",
    title: "Creează proces-verbal de transfer între locații",
  },

  projectTransfer: {
    label: "Transfer între proiecte",
    shortLabel: "Transfer proiecte",
    prefix: "TP",
    title: "Creează proces-verbal de transfer între proiecte",
  },

  // Schimbarea responsabilului echipamentelor fixe.
  responsibilityTransfer: {
    label: "Schimbare responsabil",
    shortLabel: "Schimbare responsabil",
    prefix: "SR",
    title: "Creează proces-verbal de schimbare a responsabilului",
  },
} as const;

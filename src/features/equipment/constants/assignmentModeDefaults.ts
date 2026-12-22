import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

// Configurăm modul de alocare sugerat implicit la predare.
// Gestionarul îl poate modifica individual înainte de confirmare.
export const ASSIGNMENT_MODE_DEFAULTS: Readonly<
  Partial<Record<string, AssignmentMode>>
> = {
  // Sisteme IT
  Laptop: "mobile",
  Desktop: "fixed",
  Server: "fixed",

  // Dispozitive mobile
  Telefon: "mobile",
  Tableta: "mobile",

  // Periferice
  Multifunctionala: "fixed",
  Monitor: "fixed",
  Mouse: "mobile",
  Tastatura: "mobile",
  WebCam: "mobile",
  "Kit Mouse+Tast": "mobile",

  // Echipamente de rețea
  Router: "fixed",
  Switch: "fixed",
  Firewall: "fixed",
  "Access Point": "fixed",
  Modem: "fixed",

  // Accesorii
  "Suport Monitor": "fixed",
  "Mouse Pad": "mobile",
  UPS: "fixed",
  Suflanta: "mobile",
  "Adaptor HDMI": "mobile",
  "Cablu Alimentare": "mobile",
  "Cablu VGA": "mobile",
  "Hub USB": "mobile",
  "Stick USB": "mobile",
  "Antena Wi-Fi": "mobile",
  "Geanta Laptop": "mobile",

  // Componente
  Processor: "fixed",
  "Memorie RAM": "fixed",
  "SSD Sata": "fixed",
  "SSD NVMe": "fixed",
  "HDD Extern": "mobile",
  "Placa de baza": "fixed",
  "Placa video": "fixed",
  Sursa: "fixed",
  Carcasa: "fixed",
  Cooler: "fixed",
};

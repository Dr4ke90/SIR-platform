import type { StockStatus } from "@/features/equipment/types/equipmentAssignment.type";

// Statusurile care pot fi afișate în interfață.
type DisplayStockStatus = StockStatus | "Neclasificat";

// Centralizăm culorile statusurilor operaționale.
// Centralizăm culorile statusurilor operaționale.
const STOCK_STATUS_COLORS: Record<DisplayStockStatus, string> = {
  Disponibil: "#1976d2",
  Atribuit: "#238636",
  Defect: "#d32f2f",
  "În service": "#ed7800",
  "De casat": "#9333ea",
  Casat: "#171717",
  Pierdut: "#795548",
  Neclasificat: "#9099a5",
};

interface StockStatusLabelProps {
  status?: string | null;
}

// Verificăm dacă statusul are o culoare definită.
function isDisplayStockStatus(status: string): status is DisplayStockStatus {
  return Object.prototype.hasOwnProperty.call(STOCK_STATUS_COLORS, status);
}

// Afișăm statusul operațional împreună cu indicatorul colorat.
export default function StockStatusLabel({ status }: StockStatusLabelProps) {
  // Tratăm valorile inexistente din istoricul echipamentului.
  if (!status?.trim()) {
    return <span className="text-slate-400">—</span>;
  }

  // Folosim o culoare neutră pentru statusurile necunoscute.
  const color = isDisplayStockStatus(status)
    ? STOCK_STATUS_COLORS[status]
    : "#9099a5";

  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />

      {status}
    </span>
  );
}

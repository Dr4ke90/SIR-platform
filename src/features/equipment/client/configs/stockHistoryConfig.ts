import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import WarehouseOutlinedIcon from "@mui/icons-material/WarehouseOutlined";
import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import AssignmentReturnOutlinedIcon from "@mui/icons-material/AssignmentReturnOutlined";
import PublishedWithChangesOutlinedIcon from "@mui/icons-material/PublishedWithChangesOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";

import type { SvgIconComponent } from "@mui/icons-material";

import type { StockHistoryAction } from "@/features/equipment/types/equipmentAssignment.type";

// Configurația vizuală a unui eveniment din istoricul gestiunii.
interface StockHistoryConfig {
  icon: SvgIconComponent;
  color: string;
  backgroundColor: string;
}

// Asociem fiecărei operațiuni o pictogramă și o paletă de culori.
export const STOCK_HISTORY_CONFIG: Record<
  StockHistoryAction,
  StockHistoryConfig
> = {
  Recepție: {
    icon: Inventory2OutlinedIcon,
    color: "#2563eb",
    backgroundColor: "#dbeafe",
  },

  "Preluare în gestiune": {
    icon: WarehouseOutlinedIcon,
    color: "#9333ea",
    backgroundColor: "#f3e8ff",
  },

  Predare: {
    icon: AssignmentIndOutlinedIcon,
    color: "#16a34a",
    backgroundColor: "#dcfce7",
  },

  Retur: {
    icon: AssignmentReturnOutlinedIcon,
    color: "#0284c7",
    backgroundColor: "#e0f2fe",
  },

  "Schimbare status": {
    icon: PublishedWithChangesOutlinedIcon,
    color: "#ea580c",
    backgroundColor: "#ffedd5",
  },
};

// Configurația implicită pentru evenimentele necunoscute.
const DEFAULT_STOCK_HISTORY_CONFIG: StockHistoryConfig = {
  icon: HistoryOutlinedIcon,
  color: "#64748b",
  backgroundColor: "#f1f5f9",
};

// Verificăm dacă operațiunea are o configurație definită.
function isStockHistoryAction(action: string): action is StockHistoryAction {
  return Object.prototype.hasOwnProperty.call(STOCK_HISTORY_CONFIG, action);
}

// Returnăm configurația vizuală corespunzătoare operațiunii.
export function getStockHistoryConfig(action: string): StockHistoryConfig {
  return isStockHistoryAction(action)
    ? STOCK_HISTORY_CONFIG[action]
    : DEFAULT_STOCK_HISTORY_CONFIG;
}

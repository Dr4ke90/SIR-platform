import AssignmentIndOutlinedIcon from "@mui/icons-material/AssignmentIndOutlined";
import AssignmentReturnOutlinedIcon from "@mui/icons-material/AssignmentReturnOutlined";
import SwapHorizOutlinedIcon from "@mui/icons-material/SwapHorizOutlined";
import WarehouseOutlinedIcon from "@mui/icons-material/WarehouseOutlined";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import ManageAccountsOutlinedIcon from "@mui/icons-material/ManageAccountsOutlined";

import type { SvgIconComponent } from "@mui/icons-material";

import type { MovementType } from "@/features/movements/types/movement.type";

// Configurația vizuală a unui tip de mișcare.
interface MovementTypeConfig {
  icon: SvgIconComponent;
  color: string;
  backgroundColor: string;
}

// Centralizăm pictogramele și culorile utilizate în interfață.
export const MOVEMENT_TYPE_CONFIG: Record<MovementType, MovementTypeConfig> = {
  // Predare echipamente.
  handover: {
    icon: AssignmentIndOutlinedIcon,
    color: "#15803d",
    backgroundColor: "#dcfce7",
  },

  // Retur echipamente.
  return: {
    icon: AssignmentReturnOutlinedIcon,
    color: "#0369a1",
    backgroundColor: "#e0f2fe",
  },

  // Transfer între angajați.
  employeeTransfer: {
    icon: SwapHorizOutlinedIcon,
    color: "#7e22ce",
    backgroundColor: "#f3e8ff",
  },

  // Transfer între gestiuni.
  stockroomTransfer: {
    icon: WarehouseOutlinedIcon,
    color: "#c2410c",
    backgroundColor: "#ffedd5",
  },

  // Transfer între locații.
  locationTransfer: {
    icon: LocationOnOutlinedIcon,
    color: "#0f766e",
    backgroundColor: "#ccfbf1",
  },

  // Transfer între proiecte.
  projectTransfer: {
    icon: AccountTreeOutlinedIcon,
    color: "#a16207",
    backgroundColor: "#fef9c3",
  },

  // Schimbarea responsabilului.
  responsibilityTransfer: {
    icon: ManageAccountsOutlinedIcon,
    color: "#4338ca",
    backgroundColor: "#e0e7ff",
  },
};

import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import HelpOutlineIcon from "@mui/icons-material/HelpOutline";

import type { SvgIconComponent } from "@mui/icons-material";

import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

// Configurația vizuală a unui mod de alocare.
interface AssignmentModeConfig {
  label: string;
  icon: SvgIconComponent;
  color: string;
}

// Centralizăm denumirile, pictogramele și culorile.
const ASSIGNMENT_MODE_CONFIG: Record<AssignmentMode, AssignmentModeConfig> = {
  mobile: {
    label: "Mobilă",
    icon: PersonOutlineIcon,
    color: "#1976d2",
  },

  fixed: {
    label: "Fixă",
    icon: LocationOnOutlinedIcon,
    color: "#9333ea",
  },
};

// Configurația echipamentelor atribuite anterior,
// pentru care modul de alocare nu a fost stabilit.
const UNSPECIFIED_CONFIG: AssignmentModeConfig = {
  label: "Nespecificată",
  icon: HelpOutlineIcon,
  color: "#64748b",
};

interface AssignmentModeLabelProps {
  mode?: AssignmentMode | null;
  assigned?: boolean;
}

// Returnăm denumirea modului de alocare pentru afișare,
// filtrare, sortare și căutare în tabel.
export function getAssignmentModeLabel(
  mode?: AssignmentMode | null,
  assigned = false,
): string {
  if (!mode && !assigned) {
    return "—";
  }

  if (mode === "mobile" || mode === "fixed") {
    return ASSIGNMENT_MODE_CONFIG[mode].label;
  }

  return UNSPECIFIED_CONFIG.label;
}

// Afișăm modul de alocare al echipamentului.
export default function AssignmentModeLabel({
  mode,
  assigned = false,
}: AssignmentModeLabelProps) {
  // Echipamentele fără alocare și fără responsabil
  // nu necesită afișarea unui mod de alocare.
  if (!mode && !assigned) {
    return <span className="text-slate-400">—</span>;
  }

  // Tratăm echipamentele istorice fără mod de alocare.
  const config =
    mode === "mobile" || mode === "fixed"
      ? ASSIGNMENT_MODE_CONFIG[mode]
      : UNSPECIFIED_CONFIG;

  const Icon = config.icon;

  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon
        aria-hidden="true"
        sx={{
          fontSize: 17,
          color: config.color,
          flexShrink: 0,
        }}
      />

      {config.label}
    </span>
  );
}

import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import PublishedWithChangesOutlinedIcon from "@mui/icons-material/PublishedWithChangesOutlined";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import type { BulkAction } from "@/shared/components/layout/BulkActions";

interface EquipmentBulkActionsConfigProps {
  canAssignStockroom: boolean;
  canSetAssignmentMode: boolean;
  canChangeStatus: boolean;

  onAssignStockroom: () => void;
  onSetAssignmentMode: () => void;
  onChangeStatus: () => void;
}

export const equipmentBulkActionsConfig = ({
  canAssignStockroom,
  canSetAssignmentMode,
  canChangeStatus,
  onAssignStockroom,
  onSetAssignmentMode,
  onChangeStatus,
}: EquipmentBulkActionsConfigProps): BulkAction[] => [
  {
    id: "assign-stockroom",
    label: "Preia în gestiune",
    icon: <Inventory2OutlinedIcon fontSize="small" />,
    disabled: !canAssignStockroom,
    onClick: onAssignStockroom,
  },
  {
    id: "set-assignment-mode",
    label: "Stabilește modul de alocare",
    icon: <CategoryOutlinedIcon fontSize="small" />,
    disabled: !canSetAssignmentMode,
    onClick: onSetAssignmentMode,
  },
  {
    id: "change-status",
    label: "Schimbă statusul",
    icon: <PublishedWithChangesOutlinedIcon fontSize="small" />,
    disabled: !canChangeStatus,
    onClick: onChangeStatus,
  },
];

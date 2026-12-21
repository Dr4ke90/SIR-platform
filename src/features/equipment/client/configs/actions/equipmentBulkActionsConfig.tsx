import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import PublishedWithChangesOutlinedIcon from "@mui/icons-material/PublishedWithChangesOutlined";

import type { BulkAction } from "@/shared/components/layout/BulkActions";

interface EquipmentBulkActionsConfigProps {
  canAssignStockroom: boolean;
  canChangeStatus: boolean;
  onAssignStockroom: () => void;
  onChangeStatus: () => void;
}

export const equipmentBulkActionsConfig = ({
  canAssignStockroom,
  canChangeStatus,
  onAssignStockroom,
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
    id: "change-status",
    label: "Schimbă statusul",
    icon: <PublishedWithChangesOutlinedIcon fontSize="small" />,
    disabled: !canChangeStatus,
    onClick: onChangeStatus,
  },
];

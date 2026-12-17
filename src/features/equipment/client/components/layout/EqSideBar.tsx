"use client";
import Sidebar from "@/shared/components/layout/Sidebar";
import { useEquipmentFilter } from "@/features/equipment/client/contexts/EquipmentFilterContext";
import { equipmentMenuItems } from "@/features/equipment/constants/equipmentMenuItems";

export default function EqSideBar() {
  const { selectedGroup, setSelectedGroup } = useEquipmentFilter();
  return <Sidebar title="Categorii" items={equipmentMenuItems}
    selected={selectedGroup} onSelect={setSelectedGroup} />;
}

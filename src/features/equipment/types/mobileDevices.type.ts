import { EquipmentType } from "@/features/equipment/types/equipment.type";

export interface MobileDevicesType extends EquipmentType {
  imei?: string;
  simNo?: string;
  simSn?: string;
}

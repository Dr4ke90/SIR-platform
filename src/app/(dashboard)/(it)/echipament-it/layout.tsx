import { withAccess } from "@/features/permissions/server/withAccess";
const ItEquipmentLayout = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};

export default withAccess("equipment", ItEquipmentLayout);

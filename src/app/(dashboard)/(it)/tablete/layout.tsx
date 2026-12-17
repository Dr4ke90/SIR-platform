import { withAccess } from "@/features/permissions/server/withAccess";
const TabletsLayout = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};

export default withAccess("tablets", TabletsLayout);

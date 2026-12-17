import { withAccess } from "@/features/permissions/server/withAccess";
const PhonesLayout = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};

export default withAccess("phones", PhonesLayout);

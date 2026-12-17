import { withAccess } from "@/features/permissions/server/withAccess";
import { ToastContainer } from "react-toastify";

const ReturnPageLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <>
      <>{children}</>
      <ToastContainer position="top-right" />
    </>
  );
};

export default withAccess("returns", ReturnPageLayout);

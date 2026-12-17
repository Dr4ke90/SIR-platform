import { withAccess } from "@/features/permissions/server/withAccess";
import { FileProvider } from "@/features/entries/client/contexts/FileContext";
import { ToastContainer } from "react-toastify";

const EntriesLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <FileProvider>
      <>{children}</>
      <ToastContainer position="top-right" />
    </FileProvider>
  );
};

export default withAccess("entries", EntriesLayout);

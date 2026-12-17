import React from "react";
import { InvoiceFormProvider } from "@/features/entries/client/contexts/DocumentFormContext";

const ItLayout = ({ children }: { children: React.ReactNode }) => {
  return <InvoiceFormProvider>{children}</InvoiceFormProvider>;
};

export default ItLayout;

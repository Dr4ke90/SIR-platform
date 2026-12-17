import { withAccess } from "@/features/permissions/server/withAccess";
import { ItemsListProvider } from "@/shared/contexts/ItemsListContext";
import React from "react";

const RequirementLayout = ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  return <ItemsListProvider>{children}</ItemsListProvider>;
};

export default withAccess("requirements", RequirementLayout);

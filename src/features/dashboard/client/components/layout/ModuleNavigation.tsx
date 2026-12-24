"use client";

import type { ReactNode } from "react";
import {
  Computer,
  Construction,
  AcUnit,
  PrecisionManufacturing,
  Apartment,
  DescriptionOutlined,
  ShoppingCartOutlined,
  CallMade,
  CallReceived,
  Groups,
  WorkOutline,
  AccountTreeOutlined,
  ManageAccounts,
  AdminPanelSettings,
  History,
} from "@mui/icons-material";
import { navigation, paths } from "@/config/navigation/navigation.config";
import type { ModuleId } from "@/config/navigation/navigation.types";
import { canOpenSection } from "@/config/navigation/navigation.utils";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import ModuleLayout from "@/shared/components/layout/ModuleLayout";

// Asocierea pictogramelor rămâne stabilă la reordonarea secțiunilor.
const icons: Record<string, typeof Computer> = {
  [paths.equipment]: Computer,
  "/inventar/coral-construct": Construction,
  "/inventar/coral-hvac": AcUnit,
  "/inventar/quantumtech": PrecisionManufacturing,
  "/inventar/coral-facilities": Apartment,
  [paths.requirements]: DescriptionOutlined,
  [paths.entries]: ShoppingCartOutlined,
  [paths.handovers]: CallMade,
  [paths.returns]: CallReceived,
  [paths.employees]: Groups,
  [paths.projects]: WorkOutline,
  "/organizare/departamente": AccountTreeOutlined,
  [paths.users]: ManageAccounts,
  [paths.permissions]: AdminPanelSettings,
  [paths.history]: History,
};

export default function ModuleNavigation({
  id,
  children,
}: {
  id: ModuleId;
  children: ReactNode;
}) {
  const { user } = useUser();
  const moduleConfig = navigation[id];
  const items = moduleConfig.sections.flatMap((section) => {
    const disabled = section.access === "planned";
    if (disabled ? user?.role !== "admin" : !canOpenSection(user, section))
      return [];
    const Icon = icons[section.path] ?? WorkOutline;
    return [
      { text: section.label, icon: <Icon />, value: section.path, disabled },
    ];
  });

  // Permitem accesul la noua interfață unificată
  // până la finalizarea modulului Mișcări.
  if (
    id === "movements" &&
    process.env.NODE_ENV === "development" &&
    items.length > 0
  ) {
    items.push({
      text: "Procese-verbale",
      icon: <DescriptionOutlined />,
      value: moduleConfig.path,
      disabled: false,
    });
  }
  return (
    <ModuleLayout title={moduleConfig.label} items={items}>
      {children}
    </ModuleLayout>
  );
}

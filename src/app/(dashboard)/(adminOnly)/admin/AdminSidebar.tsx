"use client";

import { usePathname, useRouter } from "next/navigation";
import { Groups, History, AdminPanelSettings } from "@mui/icons-material";
import Sidebar from "@/shared/components/layout/Sidebar";

const sections = [
  { text: "Utilizatori", value: "/admin/utilizatori", icon: <Groups /> },
  { text: "Permisiuni", value: "/admin/permisiuni", icon: <AdminPanelSettings /> },
  { text: "Istoric", value: "/admin/istoric", icon: <History /> },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  return <Sidebar title="Administrare" items={sections} selected={pathname}
    defaultExpanded onSelect={path => router.push(path)} />;
}

"use client";

import { Toolbar, Box } from "@mui/material";

import Image from "next/image";
import InventoryStats from "@/features/equipment/client/components/InventoryStats";
import { usePathname, useRouter } from "next/navigation";
import { navigation, paths } from "@/config/navigation/navigation.config";
import MovementStats from "@/features/movements/client/components/MovementStats";
import logo from "../../../../../../public/coral.png";

import UserMenu from "./UserMenu";

// Bara principală de navigare a aplicației.
export function Navbar() {
  const router = useRouter();
  const path = usePathname();

  return (
    <Box className="bg-blue-500/50">
      <Toolbar sx={{ flexWrap: "wrap" }}>
        {/* Logo-ul aplicației și navigarea către dashboard */}
        <Box className="" sx={{ marginLeft: "-20px" }}>
          <Image
            src={logo}
            alt="CORAL"
            width={80}
            className="cursor-pointer"
            onClick={() => router.push("/")}
          />
        </Box>

        {/* Statisticile și filtrele modulului activ */}
        {path === paths.equipment ? (
          <InventoryStats />
        ) : path === navigation.movements.path &&
          process.env.NODE_ENV === "development" ? (
          <MovementStats />
        ) : (
          <Box sx={{ flexGrow: 1 }} />
        )}

        {/* Meniul utilizatorului autentificat */}
        <UserMenu />
      </Toolbar>
    </Box>
  );
}

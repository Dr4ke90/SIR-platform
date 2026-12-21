"use client";

import { Toolbar, Box } from "@mui/material";

import Image from "next/image";
import { paths } from "@/config/navigation/navigation.config";
import InventoryStats from "@/features/equipment/client/components/InventoryStats";
import { usePathname, useRouter } from "next/navigation";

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
        <Box className="ml-10">
          <Image
            src={logo}
            alt="CORAL"
            width={80}
            className="cursor-pointer"
            onClick={() => router.push("/")}
          />
        </Box>

        {/* Spațiu flexibil între logo și meniul utilizatorului */}
        {path === paths.equipment ? <InventoryStats/> : <Box sx={{ flexGrow: 1 }} />}

        {/* Meniul utilizatorului autentificat */}
        <UserMenu />
      </Toolbar>
    </Box>
  );
}

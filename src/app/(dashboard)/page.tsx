"use client";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import { can, routes } from "@/features/permissions/policy";
import ItemCard from "@/features/dashboard/client/components/layout/ItemCard";
import { IMAGE_MAPPING } from "@/features/dashboard/constants/image_mapping";
import { SECTIONS } from "@/config/dashboard/modules";
import { PNG_LIST } from "@/features/dashboard/constants/png_list";
import { Alert, Box, Container, Divider } from "@mui/material";
import { StaticImageData } from "next/image";
import Link from "next/link";

import sheet from "../../../public/assets/png/sheet.png";

const Dashboard: React.FC = () => {
  const { user } = useUser();
  const getImage = (name: string): StaticImageData =>
    PNG_LIST[IMAGE_MAPPING[name]] || sheet;

  return (
    <Container
      className="dashboard flex justify-center items-center h-[90vh]"
      maxWidth={false}
      sx={{ py: 4 }}
    >
      <Box className="flex flex-col gap-4">
        {user?.role === "user" && !Object.values(routes).some((r) => can(user, r)) && (
          <Alert severity="info">Nu ai acces la niciun modul. Contactează administratorul.</Alert>
        )}
        {SECTIONS.map((section) => (
          <Box key={section.id} component="section">
            <Box className="flex justify-center gap-3 flex-wrap">
              {section.modules.map((item) => {
                if (item === "Admin" && user?.role !== "admin") return null;
                const resource = routes[item.toLowerCase()];
                if (resource && !can(user, resource)) return null;
                if (!resource && user?.role !== "admin") return null;
                const path = `/${item.toLowerCase()}`;

                return (
                  <Link
                    href={path}
                    key={item}
                    style={{ textDecoration: "none", backgroundColor: "red" }}
                  >
                    <ItemCard
                      name={item.replaceAll("-", " ")}
                      image={
                        section.name === "general" ? sheet : getImage(item)
                      }
                    />
                  </Link>
                );
              })}
            </Box>

            <Divider sx={{ width: "90%", mt: 2, mx: "auto" }} />
          </Box>
        ))}
      </Box>
    </Container>
  );
};

export default Dashboard;

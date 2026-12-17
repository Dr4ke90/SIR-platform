"use client";

import { Alert } from "@mui/material";
import { moduleIds, navigation } from "@/config/navigation/navigation.config";
import { canOpenSection } from "@/config/navigation/navigation.utils";
import { useUser } from "@/features/auth/client/contexts/AuthContext";
import ItemCard from "@/features/dashboard/client/components/layout/ItemCard";

export default function Dashboard() {
  const { user } = useUser();

  // Prezentăm doar destinațiile pe care utilizatorul le poate deschide.
  const cards = moduleIds.flatMap(id => {
    const moduleConfig = navigation[id];
    const sections = moduleConfig.sections.filter(section => canOpenSection(user, section));
    return sections.length ? [
      <ItemCard key={id} id={id} label={moduleConfig.label} href={moduleConfig.path}
        description={sections.map(section => section.label).join(" · ")} />,
    ] : [];
  });

  return (
    <div className="grid min-h-[calc(100dvh-82px)] place-items-center px-5 py-10">
      {cards.length ? (
        <nav aria-label="Module" className="flex w-full max-w-[920px] flex-wrap justify-center gap-5">
          {cards}
        </nav>
      ) : (
        <Alert severity="info">Nu ai acces la niciun modul. Contactează administratorul.</Alert>
      )}
    </div>
  );
}

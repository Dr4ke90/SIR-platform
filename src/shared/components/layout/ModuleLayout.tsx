"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import Sidebar from "./Sidebar";

interface Props {
  title: string;
  items: { text: string; value: string; icon: ReactNode; disabled?: boolean }[];
  children: ReactNode;
}

// Meniul rămâne montat când navigăm între secțiunile aceluiași modul.
export default function ModuleLayout({ title, items, children }: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const active = items.find(
    ({ value }) => pathname === value || pathname.startsWith(value + "/"),
  );

  return (
    <div className="flex min-h-[calc(100dvh-82px)]">
      <Sidebar
        title={title}
        items={items}
        selected={active?.value ?? ""}
        onSelect={(path) => router.push(path)}
      />
      <div className="min-w-0 flex-1 p-2">{children}</div>
    </div>
  );
}

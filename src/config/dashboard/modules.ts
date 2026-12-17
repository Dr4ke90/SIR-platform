import { ModuleSectionType } from "@/config/dashboard/moduleSection.type";

export const SECTIONS: ModuleSectionType[] = [
  {
    id: 1,
    name: "general",
    modules: [
      "intrari",
      "proiecte",
      "angajati",
      "necesar",
      "predare",
      "retur",
      "Admin",
    ],
  },
  {
    id: 2,
    name: "inventory",
    modules: [
      "echipament-IT",
      "coral-Construct",
      "coral-HVAC",
      "quantumtech",
      "coral-Facilities",
      "tablete",
      "telefoane",
    ],
  },
];

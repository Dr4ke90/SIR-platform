import { loadModule } from "./loadModule.mjs";

// Încărcăm configurația reală a grupurilor de echipamente
// și expresia MongoDB utilizată pentru clasificarea acestora.
export function loadEquipmentGroups() {
  // Încărcăm politica de acces.
  const policy = loadModule("src/features/permissions/policy.ts");

  // Încărcăm categoriile echipamentelor.
  const categories = loadModule(
    "src/features/equipment/constants/equipmentCategorys.ts",
  );

  // Încărcăm configurația filtrelor rapide.
  const equipmentFilters = loadModule(
    "src/features/equipment/constants/equipmentFilters.ts",
    {
      "./equipmentCategorys": categories,
      "@/features/permissions/policy": policy,
    },
  );

  // Încărcăm expresia utilizată pentru clasificarea în MongoDB.
  const groupExpression = loadModule(
    "src/features/equipment/server/expressions/buildEquipmentGroupExpression.ts",
    {
      "@/features/equipment/constants/equipmentFilters": equipmentFilters,
    },
  );

  // Expunem modulele pentru reutilizare în testele izolate.
  return {
    equipmentFilters,
    groupExpression,
  };
}

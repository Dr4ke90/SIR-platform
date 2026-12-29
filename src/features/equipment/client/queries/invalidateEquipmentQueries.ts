import type { QueryClient } from "@tanstack/react-query";

import { equipmentQueryKeys } from "@/features/equipment/client/queries/equipmentQueryKeys";

// ============================================================
// CONFIGURAȚIA INVALIDĂRILOR
// ============================================================

export interface InvalidateEquipmentQueriesOptions {
  // Identificatorii echipamentelor afectate.
  equipmentIds?: readonly string[];

  // Listele paginate ale inventarului.
  lists?: boolean;

  // Lista completă utilizată temporar de modulele existente.
  legacyList?: boolean;

  // Statisticile inventarului.
  statistics?: boolean;

  // Rezultatele selecțiilor globale.
  selection?: boolean;

  // Fișele individuale ale echipamentelor afectate.
  details?: boolean;

  // Invalidăm toate fișele individuale când se modifică
  // denumirile sau proprietățile entităților asociate.
  allDetails?: boolean;

  // Istoricul modificărilor echipamentelor afectate.
  changeLogs?: boolean;
}

// ============================================================
// INVALIDAREA INTEROGĂRILOR INVENTARULUI
// ============================================================

export async function invalidateEquipmentQueries(
  queryClient: QueryClient,
  options: InvalidateEquipmentQueriesOptions = {},
): Promise<void> {
  const {
    equipmentIds = [],
    lists = true,
    legacyList = true,
    statistics = false,
    selection = true,
    details = true,
    allDetails = false,
    changeLogs = true,
  } = options;

  // Normalizăm identificatorii și eliminăm duplicatele.
  const affectedIds = new Set(
    equipmentIds.map((id) => id.trim()).filter(Boolean),
  );

  // Extragem segmentele cheilor din configurația centralizată.
  const [equipmentRoot] = equipmentQueryKeys.all;
  const [, listKey] = equipmentQueryKeys.lists();
  const [, legacyListKey] = equipmentQueryKeys.legacyLists();
  const [, statisticsKey] = equipmentQueryKeys.statisticsRoot();
  const [, selectionKey] = equipmentQueryKeys.selectionRoot();
  const [, detailKey] = equipmentQueryKeys.details();

  // Identificăm toate interogările afectate printr-o
  // singură operațiune de invalidare a cache-ului.
  await queryClient.invalidateQueries({
    predicate: ({ queryKey }) => {
      const [root, resource] = queryKey;

      // ------------------------------------------------------
      // INTEROGĂRILE MODULULUI EQUIPMENT
      // ------------------------------------------------------

      if (root === equipmentRoot) {
        switch (resource) {
          // Listele paginate, indiferent de filtre și pagină.
          case listKey:
            return lists;

          // Lista completă temporară.
          case legacyListKey:
            return legacyList;

          // Statisticile inventarului.
          case statisticsKey:
            return statistics;

          // Rezultatele selecțiilor globale.
          case selectionKey:
            return selection;

          // Fișele individuale ale echipamentelor.
          case detailKey: {
            // Permitem dezactivarea completă a invalidării fișelor.
            if (!details) {
              return false;
            }

            // Modificarea unei entități asociate poate afecta
            // mai multe echipamente ale căror ID-uri nu le cunoaștem.
            if (allDetails) {
              return true;
            }

            // Pentru operațiunile obișnuite invalidăm exclusiv
            // echipamentele afectate.
            const equipmentId = queryKey[3];

            return (
              typeof equipmentId === "string" && affectedIds.has(equipmentId)
            );
          }

          default:
            return false;
        }
      }

      // ------------------------------------------------------
      // ISTORICUL MODIFICĂRILOR
      // ------------------------------------------------------

      if (changeLogs && root === "changeLogs" && resource === "equipment") {
        const equipmentId = queryKey[2];

        return typeof equipmentId === "string" && affectedIds.has(equipmentId);
      }

      // Păstrăm intacte interogările celorlalte module.
      return false;
    },

    // Reîncărcăm imediat doar interogările active.
    refetchType: "active",
  });
}

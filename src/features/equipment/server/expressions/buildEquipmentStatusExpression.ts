// Construim expresia MongoDB pentru determinarea statusului
// operațional al echipamentului.
// Păstrăm compatibilitatea cu regulile definite în stockLabel().
export function buildEquipmentStatusExpression() {
  return {
    $ifNull: [
      // Statusul salvat explicit are prioritate.
      "$stockStatus",

      // Determinăm statusul echipamentelor istorice
      // care nu au proprietatea stockStatus.
      {
        $cond: [
          {
            $in: [
              // Normalizăm identificatorul responsabilului absent.
              {
                $ifNull: ["$custodianId", null],
              },

              // Valorile care indică absența unui responsabil real.
              [null, "", "E0000"],
            ],
          },

          // Echipamentul necesită clasificarea inițială.
          "Neclasificat",

          // Echipamentul se află în custodia unui angajat.
          "Atribuit",
        ],
      },
    ],
  };
}

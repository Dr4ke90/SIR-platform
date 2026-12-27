// Identificatorii entităților asociate inventarului,
// rezultați în urma căutării după denumire.
export interface ResolvedEquipmentRelationFilters {
  // Responsabilii corespunzători căutării.
  custodianIds?: string[];

  // Proiectele corespunzătoare căutării.
  projectIds?: string[];

  // Gestiunile corespunzătoare căutării.
  stockroomIds?: string[];

  // Departamentele proprietare ale echipamentelor.
  ownerDepartmentIds?: string[];

  // Departamentele operaționale.
  departmentIds?: string[];

  // Locațiile corespunzătoare căutării.
  locationIds?: string[];
}

// Rezultatul rezolvării filtrelor relaționale.
// Permite oprirea procesării când un filtru activ
// nu identifică nicio entitate corespunzătoare.
export type EquipmentRelationFilterResult =
  | {
      hasMatches: true;
      filters: ResolvedEquipmentRelationFilters;
    }
  | {
      hasMatches: false;
    };

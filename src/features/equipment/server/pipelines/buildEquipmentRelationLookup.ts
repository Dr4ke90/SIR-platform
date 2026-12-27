import type { PipelineStage } from "mongoose";

import type { EquipmentSortRelation } from "@/features/equipment/types/equipmentSort.type";

import EmployeeModel from "@/features/employees/server/models/employee.model";
import ProjectModel from "@/features/projects/server/models/project.model";
import StockroomModel from "@/features/stockrooms/server/models/stockroom.model";
import DepartmentModel from "@/features/departments/server/models/department.model";
import LocationModel from "@/features/locations/server/models/location.model";

import LegacyModel from "@/infrastructure/database/legacyUnit.model";

// Asociem fiecare relație cu numele real al colecției MongoDB.
const relationCollections: Record<EquipmentSortRelation, string> = {
  employee: EmployeeModel.collection.name,
  project: ProjectModel.collection.name,
  stockroom: StockroomModel.collection.name,
  department: DepartmentModel.collection.name,
  location: LocationModel.collection.name,
};

// Identificăm entitățile păstrate și în colecția istorică.
const legacyKinds: Partial<Record<EquipmentSortRelation, string>> = {
  stockroom: "stockrooms",
  department: "departments",
  location: "locations",
};

/**
 * Construiește etapele MongoDB necesare obținerii
 * unei entități asociate echipamentului.
 */
export function buildEquipmentRelationLookup(
  relation: EquipmentSortRelation,
  localField: string,
  outputField: string,
): PipelineStage[] {
  // Respingem relațiile necunoscute.
  if (!Object.hasOwn(relationCollections, relation)) {
    throw new Error("Relația de sortare este invalidă.");
  }

  const collection = relationCollections[relation];
  const legacyKind = legacyKinds[relation];

  const currentField = `${outputField}Current`;
  const legacyField = `${outputField}Legacy`;

  // Gestiunile necesită și informațiile de amplasare.
  // Pentru celelalte entități avem nevoie doar de denumire.
  const projection =
    relation === "stockroom"
      ? {
          _id: 0,
          name: 1,
          departmentId: 1,
          locationId: 1,
        }
      : {
          _id: 0,
          name: 1,
        };

  // Căutăm entitatea în colecția principală.
  const stages: PipelineStage[] = [
    {
      $lookup: {
        from: collection,
        localField,
        foreignField: "id",
        pipeline: [{ $project: projection }, { $limit: 1 }],
        as: currentField,
      },
    },
  ];

  // Pentru entitățile istorice verificăm suplimentar
  // colecția comună, folosind tipul corespunzător.
  if (legacyKind) {
    stages.push({
      $lookup: {
        from: LegacyModel.collection.name,
        localField,
        foreignField: "id",
        pipeline: [
          { $match: { kind: legacyKind } },
          { $project: projection },
          { $limit: 1 },
        ],
        as: legacyField,
      },
    });
  }

  // Extragem primul rezultat din colecția principală.
  const currentValue = {
    $arrayElemAt: [`$${currentField}`, 0],
  };

  // Acordăm prioritate înregistrării curente.
  // Utilizăm înregistrarea istorică atunci când aceasta lipsește.
  const resolvedValue = legacyKind
    ? {
        $ifNull: [currentValue, { $arrayElemAt: [`$${legacyField}`, 0] }, null],
      }
    : {
        $ifNull: [currentValue, null],
      };

  // Salvăm temporar entitatea rezolvată.
  stages.push({
    $set: {
      [outputField]: resolvedValue,
    },
  });

  // Eliminăm rezultatele intermediare pentru a reduce
  // dimensiunea documentelor procesate ulterior.
  stages.push({
    $unset: legacyKind ? [currentField, legacyField] : currentField,
  });

  return stages;
}

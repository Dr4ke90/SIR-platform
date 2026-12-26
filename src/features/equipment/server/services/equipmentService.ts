import {
  listDepartments,
  getDepartment,
} from "@/features/departments/server/services/departmentService";
import { listLocations } from "@/features/locations/server/services/locationService";
import { listStockrooms } from "@/features/stockrooms/server/services/stockroomService";
import * as equipmentRepository from "@/features/equipment/server/repositories/equipmentRepo";
import * as employeeRepo from "@/features/employees/server/repositories/employeeRepo";
import * as projectRepo from "@/features/projects/server/repositories/projectRepo";
import * as entriesRepo from "@/features/entries/server/repositories/entriesRepo";
import * as usersRepo from "@/features/users/server/repositories/usersRepo";
import { ClientSession } from "mongoose";
import type {
  EquipmentType,
  StoredEquipment,
} from "@/features/equipment/types/equipment.type";
import type { EnrichedStoredEquipment } from "@/features/equipment/types/enrichedEquipment.type";
import { enrichStockHistory } from "@/features/equipment/server/services/stockHistoryService";

export async function readAllEquipments(): Promise<EnrichedStoredEquipment[]> {
  const [equipments, employees, projects, entries, users] = await Promise.all([
    equipmentRepository.getAllEquipment(),
    employeeRepo.getAllEmployees(),
    projectRepo.getAllProjects(),
    entriesRepo.getAllEntries(),
    usersRepo.getAllUsers(),
  ]);

  const [rooms, departments, locations] = await Promise.all([
    listStockrooms(),
    listDepartments(),
    listLocations(),
  ]);
  const stockrooms = new Map(rooms.map((x) => [x.id, x]));
  const departmentNames = new Map(departments.map((x) => [x.id, x.name]));
  const locationNames = new Map(locations.map((x) => [x.id, x.name]));
  const usersMap = new Map<string, string>();
  users.forEach((user) => {
    usersMap.set(user.id, user.name);
  });

  const employeeMap = new Map<string, string>();
  employees.forEach((employee) => {
    employeeMap.set(employee.id, employee.name);
  });

  const projectMap = new Map<string, string>();
  projects.forEach((project) => {
    projectMap.set(project.id, project.name);
  });

  const itemToEntryMap = new Map<string, (typeof entries)[number]>();
  entries.forEach((entry) => {
    entry.items?.forEach((itemId: string) => {
      itemToEntryMap.set(itemId, entry);
    });
  });

  const enrichedEquipments: EnrichedStoredEquipment[] = equipments.map(
    (equipment: StoredEquipment) => {
      const room = stockrooms.get(equipment.stockroomId ?? "");
      const entryInfo = itemToEntryMap.get(equipment.id);

      // Completăm istoricul operațional cu numele operatorilor.
      // Reutilizăm dicționarul utilizatorilor deja încărcați.
      // Completăm istoricul folosind operatorii deja încărcați.
      const stockHistory = enrichStockHistory(equipment.stockHistory, usersMap);

      return {
        ...equipment,
        stockHistory,
        stockroomName: room?.name ?? "—",
        ownerDepartmentName:
          departmentNames.get(equipment.ownerDepartmentId ?? "") ?? "—",
        departmentName:
          departmentNames.get(
            room?.departmentId ?? equipment.departmentId ?? "",
          ) ?? "—",
        locationName:
          locationNames.get(room?.locationId ?? equipment.locationId ?? "") ??
          "—",

        custodianName:
          equipment.custodianId === "E0000"
            ? "-"
            : (employeeMap.get(equipment.custodianId ?? "") ?? "-"),

        creatorName: usersMap.get(equipment.createdBy ?? "") ?? "-",

        projectName:
          equipment.custodianId === "E0000"
            ? "-"
            : (projectMap.get(equipment.projectId ?? "") ?? "-"),

        requirementId: entryInfo?.requirementId ?? "-",

        entryId: entryInfo?.id ?? "-",

        refInvoice: entryInfo?.sn ?? equipment.refInvoice ?? "-",

        // Informații preluate din documentul de achiziție asociat.
        purchaseDate: entryInfo?.date ?? null,
        vendorName: entryInfo?.vendor ?? null,
      };
    },
  );

  return enrichedEquipments;
}

export async function readEquipmentById(id: string) {
  const equipment = await equipmentRepository.getEquipmentById(id);

  if (!equipment) {
    return null;
  }

  // Identificăm departamentul proprietar al echipamentului.
  const ownerDepartment = equipment.ownerDepartmentId
    ? await getDepartment(equipment.ownerDepartmentId)
    : null;

  return {
    ...equipment,
    ownerDepartmentName: ownerDepartment?.name ?? "—",
  };
}

export async function addEquipment(body: EquipmentType) {
  return await equipmentRepository.createEquipment(body);
}

export async function addBatchEquipment(
  items: EquipmentType[],
  session?: ClientSession,
) {
  return await Promise.all(
    items.map(async (item) => {
      return await equipmentRepository.createEquipment(item, session);
    }),
  );
}

export async function updateEquipment(
  id: string,
  data: Record<string, unknown>,
) {
  const normalizedData = {
    ...data,
    ...("price" in data && {
      price:
        data.price === "" ||
        data.price === "N/A" ||
        data.price === undefined ||
        data.price === null
          ? null
          : Number(data.price),
    }),
  };

  if (normalizedData.price !== null && Number.isNaN(normalizedData.price)) {
    throw new Error("Preț invalid. Trebuie să fie un număr.");
  }

  return await equipmentRepository.updateEquipmentById(id, normalizedData);
}

export async function updateEquipmentDataInTransaction(
  employeeId: string,
  projectId: string,
  pvId: string,
  eqList: string[],
  session: ClientSession,
) {
  return await equipmentRepository.updateEquipmentDataInTransaction(
    employeeId,
    projectId,
    pvId,
    eqList,
    session,
  );
}

import { listStockrooms } from "@/features/stockrooms/server/services/stockroomService";
import { can, device, type Access } from "@/features/permissions/policy";
import * as employeeRepository from "@/features/employees/server/repositories/employeeRepo";
import * as equipRepository from "@/features/equipment/server/repositories/equipmentRepo";
import type { ClientSession } from "mongoose";

export async function readAllEmployees(actor: Access) {
  const [employees, equipment] = await Promise.all([
    employeeRepository.getAllEmployees(),
    equipRepository.getAllEquipment(),
  ]);

  const rooms = new Map(
    (await listStockrooms()).map((x) => [x.managerId, x.name]),
  );
  const counts = new Map<string, number>();
  for (const item of equipment) {
    if (
      !can(actor, device(item)) ||
      item.stockroomId ||
      !item.custodianId ||
      item.custodianId === "E0000"
    )
      continue;
    counts.set(item.custodianId, (counts.get(item.custodianId) ?? 0) + 1);
  }
  const enrichedEmployees = employees
    .filter((employee) => employee.id !== "E0000")
    .map((employee) => {
      const equipmentCount = counts.get(employee.id) ?? 0;

      return {
        ...employee,
        eqNo: equipmentCount,
        managedRoom: rooms.get(employee.id) ?? "—",
      };
    });

  return enrichedEmployees;
}

// Permitem citirea angajatului inclusiv în cadrul unei tranzacții.
export async function readEmployeeById(id: string, session?: ClientSession) {
  return employeeRepository.getEmployeeById(id, session);
}

export async function addEmployee(
  data: Parameters<typeof employeeRepository.createEmployee>[0],
) {
  return await employeeRepository.createEmployee(data);
}

export async function updateEmployee(
  id: string,
  data: Parameters<typeof employeeRepository.updateEmployeeById>[1],
) {
  return await employeeRepository.updateEmployeeById(id, data);
}

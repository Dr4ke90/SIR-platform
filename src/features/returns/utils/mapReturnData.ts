import { EmployeeType } from "@/features/employees/types/employee.type";
import { EquipmentType } from "@/features/equipment/types/equipment.type";
import { ProjectType } from "@/features/projects/types/project.type";
import { HandoverSheet } from "@/features/handovers/types/handoverSheet.type";
import { User } from "@/features/users/types/user.type";

export const mapReturnDataForDocx = (
  data: HandoverSheet,
  users: User[],
  employees: EmployeeType[],
  projects: ProjectType[],
  equipments: EquipmentType[],
) => {
  const dateObj = new Date(data.date);
  const day = dateObj.getDate().toString().padStart(2, "0");
  const month = (dateObj.getMonth() + 1).toString().padStart(2, "0");
  const year = dateObj.getFullYear();
  const formattedDate = `${day}.${month}.${year}`;

  const handoverPersonName =
    employees?.find(e => e.id === data!.handoverPersonId)?.name || users?.find(u => u.id === data!.handoverPersonId)?.name ||
    data.handoverPersonId;

  const recipientPersonName =
    employees?.find((e: EmployeeType) => e.id === data.recipientPersonId)
      ?.name || data.recipientPersonId;

  const projectName =
    projects?.find((p) => p.id === data.projectId)?.name || data.projectId;

  const mappedEquipments = equipments?.filter((e) =>
    data.eqList.includes(e.id),
  );

  return {
    id: data.id,
    date: formattedDate,
    handoverPerson: handoverPersonName,
    recipientPerson: recipientPersonName,
    project: projectName,
    equipment: mappedEquipments,
  };
};

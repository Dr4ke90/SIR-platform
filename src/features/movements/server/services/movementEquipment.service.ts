import "server-only";
import type { ClientSession } from "mongoose";

import { assets } from "@/features/equipment/server/repositories/equipmentCustodyRepo";

import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";

import type {
  CreateMovementInput,
  CreateMovementItem,
} from "@/features/movements/types/createMovement.type";
import type { MovementType } from "@/features/movements/types/movement.type";

import { getEquipmentDocumentActions } from "@/features/equipment/utils/getEquipmentDocumentActions";

import { EQUIPMENT_DOCUMENT_ACTION_LABELS } from "@/features/equipment/constants/equipmentDocumentActions";
import { MovementError } from "@/features/movements/server/errors/MovementError";

// Identificăm echipamentele incluse în procesul-verbal
// și păstrăm ordinea în care au fost introduse în formular.
export async function resolveMovementEquipment(
  items: readonly CreateMovementItem[],
  session: ClientSession,
): Promise<CustodyEquipment[]> {
  // Un proces-verbal trebuie să conțină cel puțin un echipament.
  if (items.length === 0) {
    throw new MovementError(
      "Procesul-verbal trebuie să conțină cel puțin un echipament.",
      400,
      "items",
    );
  }

  // Extragem identificatorii echipamentelor validate anterior.
  const equipmentIds = items.map((item) => item.equipmentId);

  // Prevenim procesarea multiplă a aceluiași echipament.
  if (new Set(equipmentIds).size !== equipmentIds.length) {
    throw new MovementError(
      "Lista conține echipamente duplicate.",
      400,
      "items",
    );
  }

  // Încărcăm toate echipamentele printr-o singură interogare.
  const equipment = await assets(equipmentIds, session);

  // Indexăm echipamentele după identificator pentru
  // acces rapid și reconstruirea ordinii originale.
  const equipmentMap = new Map<string, CustodyEquipment>();

  for (const item of equipment) {
    // Prevenim procesarea unor înregistrări ambigue
    // dacă există identificatori duplicați în inventar.
    if (equipmentMap.has(item.id)) {
      throw new MovementError(
        "Există identificatori duplicați în inventar.",
        409,
        "items",
      );
    }

    equipmentMap.set(item.id, item);
  }

  // Verificăm existența fiecărui echipament și reconstruim
  // lista în ordinea stabilită în procesul-verbal.
  return equipmentIds.map((equipmentId, index) => {
    const item = equipmentMap.get(equipmentId);

    if (!item) {
      throw new MovementError(
        `Echipamentul ${equipmentId} nu există în inventar.`,
        404,
        `items.${index}.equipmentId`,
      );
    }

    return item;
  });
}

// Verificăm dacă toate echipamentele incluse în document
// sunt eligibile pentru tipul de mișcare solicitat.
export function validateMovementEquipmentEligibility(
  type: MovementType,
  equipment: readonly CustodyEquipment[],
): void {
  // Un proces-verbal trebuie să conțină echipamente.
  if (equipment.length === 0) {
    throw new MovementError(
      "Procesul-verbal trebuie să conțină cel puțin un echipament.",
      400,
      "items",
    );
  }

  // Verificăm individual fiecare echipament din document.
  equipment.forEach((item, index) => {
    // Reutilizăm regulile de business din modulul Equipment.
    const allowedActions = getEquipmentDocumentActions(item);

    // Respingem operațiunile incompatibile cu situația
    // actuală a echipamentului.
    if (!allowedActions.includes(type)) {
      const actionLabel = EQUIPMENT_DOCUMENT_ACTION_LABELS[type];

      throw new MovementError(
        `Echipamentul ${item.id} nu permite operațiunea „${actionLabel}”.`,
        409,
        `items.${index}.equipmentId`,
      );
    }
  });
}

// Identificăm echipamentele și verificăm eligibilitatea
// acestora în cadrul tranzacției procesului-verbal.
export async function resolveEligibleMovementEquipment(
  type: MovementType,
  items: readonly CreateMovementItem[],
  session: ClientSession,
): Promise<CustodyEquipment[]> {
  // Citim situația actuală a echipamentelor din inventar.
  const equipment = await resolveMovementEquipment(items, session);

  // Validăm întregul lot înainte de efectuarea modificărilor.
  validateMovementEquipmentEligibility(type, equipment);

  return equipment;
}

// Verificăm dacă echipamentele aparțin efectiv sursei
// declarate în procesul-verbal.
export function validateMovementEquipmentSource(
  movement: CreateMovementInput,
  equipment: readonly CustodyEquipment[],
): void {
  // Verificăm corespondența dintre articolele documentului
  // și echipamentele identificate în inventar.
  if (equipment.length === 0 || equipment.length !== movement.items.length) {
    throw new MovementError(
      "Lista echipamentelor nu corespunde procesului-verbal.",
      409,
      "items",
    );
  }

  equipment.forEach((item, index) => {
    const field = `items.${index}.equipmentId`;

    // Verificăm identificatorul și ordinea echipamentelor.
    if (item.id !== movement.items[index].equipmentId) {
      throw new MovementError(
        "Echipamentul identificat nu corespunde articolului selectat.",
        409,
        field,
      );
    }

    // Predările și transferurile între gestiuni necesită
    // verificarea gestiunii din care provine echipamentul.
    // La predare, fiecare echipament își păstrează gestiunea.
    // Autorizarea gestiunilor se efectuează separat.
    if (movement.type === "handover") {
      if (!item.stockroomId?.trim()) {
        throw new MovementError(
          `Echipamentul ${item.id} nu aparține unei gestiuni.`,
          409,
          field,
        );
      }

      return;
    }

    // Transferul între gestiuni necesită verificarea
    // apartenenței la gestiunea sursă selectată.
    if (movement.type === "stockroomTransfer") {
      if (item.stockroomId !== movement.source.stockroomId) {
        throw new MovementError(
          `Echipamentul ${item.id} nu aparține gestiunii sursă.`,
          409,
          field,
        );
      }

      return;
    }

    // Verificăm responsabilul actual al echipamentului.
    if (item.custodianId !== movement.source.employeeId) {
      throw new MovementError(
        `Echipamentul ${item.id} nu se află în responsabilitatea angajatului selectat.`,
        409,
        field,
      );
    }

    // Verificăm proiectul în care este înregistrat echipamentul.
    if (item.projectId !== movement.source.projectId) {
      throw new MovementError(
        `Echipamentul ${item.id} nu aparține proiectului sursă.`,
        409,
        field,
      );
    }

    // Transferul între locații necesită identificarea
    // exactă a amplasamentului actual.
    if (movement.type === "locationTransfer") {
      if (!item.locationId) {
        throw new MovementError(
          `Echipamentul ${item.id} nu are o locație înregistrată.`,
          409,
          field,
        );
      }

      if (item.locationId !== movement.source.locationId) {
        throw new MovementError(
          `Echipamentul ${item.id} nu se află în locația sursă.`,
          409,
          field,
        );
      }
    }
  });
}

// Verificăm dacă echipamentele incluse în schimbarea
// responsabilului aparțin aceluiași context organizațional.
export function validateResponsibilityTransferContext(
  equipment: readonly CustodyEquipment[],
): void {
  if (equipment.length === 0) {
    throw new MovementError(
      "Selectează cel puțin un echipament.",
      400,
      "items",
    );
  }

  // Primul echipament stabilește contextul de referință.
  const reference = equipment[0];

  const departmentId = reference.departmentId ?? null;
  const locationId = reference.locationId ?? null;

  // Comparăm fiecare echipament cu primul articol.
  for (let index = 1; index < equipment.length; index++) {
    const item = equipment[index];

    const field = `items.${index}.equipmentId`;

    // Nu permitem combinarea departamentelor diferite.
    if ((item.departmentId ?? null) !== departmentId) {
      throw new MovementError(
        `Echipamentul ${item.id} aparține unui alt departament.`,
        409,
        field,
      );
    }

    // Nu permitem combinarea locațiilor diferite.
    if ((item.locationId ?? null) !== locationId) {
      throw new MovementError(
        `Echipamentul ${item.id} se află într-o altă locație.`,
        409,
        field,
      );
    }
  }
}

// Identificăm echipamentele și verificăm eligibilitatea
// și proveniența acestora înainte de procesarea mișcării.
export async function resolveValidatedMovementEquipment(
  movement: CreateMovementInput,
  session: ClientSession,
): Promise<CustodyEquipment[]> {
  // Citim echipamentele și verificăm dacă operațiunea este permisă.
  const equipment = await resolveEligibleMovementEquipment(
    movement.type,
    movement.items,
    session,
  );

  // Verificăm dacă echipamentele aparțin sursei declarate.
  validateMovementEquipmentSource(movement, equipment);

  // Schimbarea responsabilului trebuie să păstreze
  // același departament și aceeași locație pentru întregul lot.
  if (movement.type === "responsibilityTransfer") {
    validateResponsibilityTransferContext(equipment);
  }

  return equipment;
}

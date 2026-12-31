import type { ClientSession } from "mongoose";
import Model from "@/features/equipment/server/models/equipmentBaseSchema";
import type { CustodyEquipment } from "@/features/equipment/types/custodyEquipment.type";
import type { AssignmentMode } from "@/features/equipment/types/equipmentAssignment.type";

// Proprietățile necesare operațiunilor de custodie,
// schimbării statusului și proceselor-verbale.
const custodyEquipmentProjection = {
  _id: 0,

  // Identificarea echipamentului.
  id: 1,
  type: 1,
  category: 1,

  // Informațiile tehnice.
  model: 1,
  series: 1,
  config: 1,

  // Informațiile specifice telefoanelor și tabletelor.
  imei: 1,
  simNo: 1,
  simSn: 1,

  // Apartenența patrimonială a echipamentului.
  ownerDepartmentId: 1,

  // Informațiile despre custodia actuală.
  custodianId: 1,
  projectId: 1,
  departmentId: 1,
  locationId: 1,

  stockroomId: 1,

  // Modul de alocare curent al echipamentului.
  assignmentMode: 1,

  // Statusul operațional și observațiile.
  stockStatus: 1,
  notes: 1,
} as const;

// Încărcăm echipamentele solicitate în cadrul tranzacției curente.
// Istoricul statusurilor este inclus doar la cerere.
export async function assets(
  ids: string[],
  session: ClientSession,
  includeStatusHistory = false,
): Promise<CustodyEquipment[]> {
  // Construim proiecția în funcție de necesitățile operațiunii.
  const projection = {
    ...custodyEquipmentProjection,

    // Selectăm exclusiv informațiile necesare determinării
    // statusului anterior declarării pierderii.
    ...(includeStatusHistory && {
      "stockHistory.action": 1,
      "stockHistory.from": 1,
      "stockHistory.to": 1,
    }),
  };

  // Citim toate echipamentele printr-o singură interogare.
  return Model.find(
    {
      id: { $in: ids },
    },
    projection,
  )
    .session(session)
    .lean<CustodyEquipment[]>()
    .exec();
}

// Actualizăm echipamentul și înregistrăm evenimentul
// în cadrul aceleiași tranzacții MongoDB.
export function record(
  id: string,
  values: object,
  event: object,
  session: ClientSession,
  documentId?: string,
) {
  return Model.updateOne(
    { id },
    {
      $set: values,
      $push: {
        stockHistory: event,

        // Asociem procesul-verbal doar dacă operațiunea
        // este efectuată în baza unui document.
        ...(documentId && { pvRef: documentId }),
      },
    },
    {
      session,

      // Executăm validatorii Mongoose la actualizare.
      runValidators: true,

      // Respingem proprietățile necunoscute schemei
      // pentru a preveni eliminarea lor silențioasă.
      strict: "throw",
    },
  );
}

// Verificăm dacă toate echipamentele au fost actualizate
// corect înainte de confirmarea tranzacției.
export async function verifyAssignmentModePersistence(
  equipmentIds: string[],
  assignmentMode: AssignmentMode,
  operationId: string,
  actorId: string,
  session: ClientSession,
): Promise<boolean> {
  // Respingem selecțiile goale sau cu identificatori duplicați.
  if (
    equipmentIds.length === 0 ||
    new Set(equipmentIds).size !== equipmentIds.length
  ) {
    return false;
  }

  // Verificăm direct documentele MongoDB în cadrul tranzacției,
  // fără aplicarea valorilor implicite din schema Mongoose.
  const documents = await Model.collection
    .find(
      {
        id: { $in: equipmentIds },

        // Verificăm proprietățile actualizate.
        assignmentMode,
        updatedBy: actorId,

        // Verificăm existența evenimentului corespunzător
        // operațiunii curente în istoricul fiecărui echipament.
        stockHistory: {
          $elemMatch: {
            operationId,
            action: "Stabilire mod de alocare",
            assignmentMode,
            actor: actorId,
          },
        },
      },
      {
        session,

        // Citim exclusiv identificatorii necesari verificării.
        projection: {
          _id: 0,
          id: 1,
        },
      },
    )
    .toArray();

  // Verificăm corespondența exactă dintre echipamentele
  // solicitate și cele actualizate corect.
  const persistedIds = new Set(documents.map((document) => document.id));

  return (
    documents.length === equipmentIds.length &&
    equipmentIds.every((id) => persistedIds.has(id))
  );
}

// Verificăm dacă toate echipamentele au fost preluate efectiv
// în gestiune înainte de confirmarea tranzacției.
export async function verifyStockroomAssignmentPersistence(
  equipmentIds: string[],
  stockroomId: string,
  ownerDepartmentId: string,
  operationId: string,
  actorId: string,
  reason: string,
  session: ClientSession,
): Promise<boolean> {
  // Respingem selecțiile goale sau cu identificatori duplicați.
  if (
    equipmentIds.length === 0 ||
    new Set(equipmentIds).size !== equipmentIds.length
  ) {
    return false;
  }

  // Verificăm direct documentele MongoDB pentru a confirma
  // că proprietățile au fost salvate efectiv.
  const documents = await Model.collection
    .find(
      {
        id: { $in: equipmentIds },

        stockroomId,

        // Confirmăm salvarea departamentului proprietar.
        ownerDepartmentId,

        // Verificăm statusul operațional.
        stockStatus: "Disponibil",

        // Verificăm autorul modificării.
        updatedBy: actorId,

        // Echipamentele din gestiune nu au custodie personală.
        custodianId: null,
        assignmentMode: null,

        // Eliminăm asocierea cu atribuirea anterioară.
        projectId: null,
        departmentId: null,
        locationId: null,

        // Confirmăm că istoricul aceleiași operațiuni conține
        // gestiunea și departamentul proprietar corecte.
        stockHistory: {
          $elemMatch: {
            operationId,
            action: "Preluare în gestiune",
            actor: actorId,
            stockroomId,
            ownerDepartmentId,
            from: "Neclasificat",
            to: "Disponibil",
            reason,
          },
        },
      },
      {
        session,

        // Citim exclusiv proprietățile necesare verificării.
        projection: {
          _id: 0,
          id: 1,
        },
      },
    )
    .toArray();

  // Verificăm numărul documentelor actualizate.
  if (documents.length !== equipmentIds.length) {
    return false;
  }

  // Verificăm corespondența exactă dintre identificatorii
  // solicitați și echipamentele actualizate.
  const persistedIds = new Set(documents.map((document) => document.id));

  return equipmentIds.every((id) => persistedIds.has(id));
}

// Verificăm persistența modificărilor de custodie
// pentru toate echipamentele incluse în predare.
export async function verifyHandoverPersistence(
  items: readonly {
    equipmentId: string;
    assignmentMode: AssignmentMode;
  }[],
  stockroomId: string,
  employeeId: string,
  projectId: string,
  documentId: string,
  operationId: string,
  actorId: string,
  session: ClientSession,
): Promise<boolean> {
  const equipmentIds = items.map((item) => item.equipmentId);

  // Respingem listele goale și identificatorii duplicați.
  if (
    equipmentIds.length === 0 ||
    new Set(equipmentIds).size !== equipmentIds.length
  ) {
    return false;
  }

  // Grupăm echipamentele după modul de alocare
  // pentru verificarea individuală a fiecărui articol.
  const modes: AssignmentMode[] = ["mobile", "fixed"];

  const conditions = modes.flatMap((mode) => {
    const ids = items
      .filter((item) => item.assignmentMode === mode)
      .map((item) => item.equipmentId);

    if (ids.length === 0) {
      return [];
    }

    return [
      {
        id: { $in: ids },
        assignmentMode: mode,

        // Verificăm evenimentul asociat predării curente.
        stockHistory: {
          $elemMatch: {
            operationId,
            documentId,
            action: "Predare",
            actor: actorId,
            employee: employeeId,
            project: projectId,
            stockroomId,
            assignmentMode: mode,
            from: "Disponibil",
            to: "Atribuit",
          },
        },
      },
    ];
  });

  // Evităm construirea unei interogări fără condiții valide.
  if (conditions.length === 0) {
    return false;
  }

  // Verificăm direct valorile persistate în MongoDB
  // în cadrul aceleiași tranzacții.
  const documents = await Model.collection
    .find(
      {
        // Verificăm proprietățile comune întregului lot.
        stockroomId,
        custodianId: employeeId,
        projectId,
        stockStatus: "Atribuit",
        updatedBy: actorId,

        // Eliminarea vechiului context operațional.
        departmentId: null,
        locationId: null,

        // Verificăm asocierea procesului-verbal.
        pvRef: documentId,

        // Verificăm alocarea și istoricul fiecărui grup.
        $or: conditions,
      },
      {
        session,

        // Citim exclusiv identificatorii echipamentelor.
        projection: {
          _id: 0,
          id: 1,
        },
      },
    )
    .toArray();

  // Confirmăm corespondența exactă dintre articolele
  // documentului și echipamentele actualizate.
  const persistedIds = new Set(documents.map((document) => document.id));

  return (
    documents.length === equipmentIds.length &&
    equipmentIds.every((id) => persistedIds.has(id))
  );
}

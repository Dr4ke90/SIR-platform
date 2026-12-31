import "server-only";

import { Schema, model, models } from "mongoose";

import type { Model } from "mongoose";

import { MOVEMENT_TYPES } from "@/features/movements/constants/movementTypes";

import type { MovementDocument } from "@/features/movements/types/movement.type";

import { isMovementType } from "@/features/movements/utils/isMovementType";

import { movementPartySchema } from "@/features/movements/server/models/movementParty.schema";

import { movementItemSchema } from "@/features/movements/server/models/movementItem.schema";

// Schema principală a proceselor-verbale de mișcare.
const movementSchema = new Schema<MovementDocument>(
  {
    // Numărul unic al procesului-verbal.
    id: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      trim: true,
    },

    // Tipul operațiunii efectuate.
    type: {
      type: String,
      required: true,
      enum: Object.keys(MOVEMENT_TYPES),
      immutable: true,
    },

    // Data emiterii procesului-verbal.
    date: {
      type: Date,
      required: true,
      default: Date.now,
    },

    // Identificatorul comun al operațiunii și al logurilor.
    operationId: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
    },

    // Participantul de la care pleacă echipamentele.
    source: {
      type: movementPartySchema,
      required: true,
    },

    // Participantul către care ajung echipamentele.
    destination: {
      type: movementPartySchema,
      required: true,
    },

    // Echipamentele incluse în procesul-verbal.
    items: {
      type: [movementItemSchema],
      required: true,
      default: undefined,

      validate: [
        {
          // Documentul trebuie să conțină cel puțin un echipament.
          validator: (items: MovementDocument["items"]) =>
            Array.isArray(items) && items.length > 0,

          message:
            "Procesul-verbal trebuie să conțină cel puțin un echipament.",
        },

        {
          // Nu permitem același echipament de mai multe ori.
          validator: (items: MovementDocument["items"]) => {
            if (!Array.isArray(items)) return false;

            const ids = items.map((item) => item?.equipmentId);

            return ids.every(Boolean) && new Set(ids).size === ids.length;
          },

          message: "Lista conține echipamente duplicate sau invalide.",
        },
      ],
    },

    // Observațiile generale ale documentului.
    notes: {
      type: String,
      trim: true,
      default: "",
    },

    // Utilizatorul care a emis documentul.
    createdBy: {
      type: String,
      required: true,
      immutable: true,
    },

    // Numele utilizatorului la momentul emiterii.
    createdByName: {
      type: String,
      required: true,
      immutable: true,
      trim: true,
    },

    // Utilizatorul care a efectuat ultima modificare.
    updatedBy: {
      type: String,
      default: null,
    },
  },
  {
    collection: "movements",
    timestamps: true,
    id: false,
  },
);

// Verificăm corespondența dintre prefixul documentului
// și tipul operațiunii selectate.
movementSchema.pre("validate", function () {
  if (!isMovementType(this.type) || !this.id) return;

  const prefix = MOVEMENT_TYPES[this.type].prefix;

  const numericPart = this.id.slice(prefix.length);

  if (
    !this.id.startsWith(prefix) ||
    !/^\d{4,}$/.test(numericPart) ||
    /^0+$/.test(numericPart)
  ) {
    this.invalidate(
      "id",
      `Identificator invalid pentru operațiunea ${this.type}.`,
    );
  }
});

// Verificăm compatibilitatea participanților
// cu tipul procesului-verbal.
movementSchema.pre("validate", function () {
  const { source, destination, type } = this;

  if (!source || !destination) return;

  switch (type) {
    // Predarea are loc între două persoane.
    // Primitorul trebuie să fie asociat unui proiect.
    case "handover":
      if (source.kind !== "employee" || destination.kind !== "employee") {
        this.invalidate(
          "destination",
          "Predarea necesită doi participanți de tip angajat.",
        );
      }

      if (!destination.projectId?.trim()) {
        this.invalidate(
          "destination.projectId",
          "Proiectul primitorului este obligatoriu.",
        );
      }

      break;

    // Returul are loc între două persoane.
    // Păstrăm proiectul din care se returnează echipamentele.
    case "return":
      if (source.kind !== "employee" || destination.kind !== "employee") {
        this.invalidate(
          "source",
          "Returul necesită doi participanți de tip angajat.",
        );
      }

      if (!source.projectId?.trim()) {
        this.invalidate(
          "source.projectId",
          "Proiectul de proveniență este obligatoriu.",
        );
      }

      break;

    case "employeeTransfer":
      if (
        source.kind !== "employee" ||
        destination.kind !== "employee" ||
        source.employeeId === destination.employeeId
      ) {
        this.invalidate(
          "destination",
          "Transferul necesită doi angajați diferiți.",
        );
      }
      break;

    // Schimbarea responsabilului păstrează contextul organizațional.
    case "responsibilityTransfer":
      if (
        source.kind !== "employee" ||
        destination.kind !== "employee" ||
        source.employeeId === destination.employeeId
      ) {
        this.invalidate(
          "destination.employeeId",
          "Schimbarea responsabilului necesită doi angajați diferiți.",
        );

        break;
      }

      // Proiectul trebuie să existe și să rămână neschimbat.
      if (!source.projectId || source.projectId !== destination.projectId) {
        this.invalidate(
          "destination.projectId",
          "Schimbarea responsabilului nu permite modificarea proiectului.",
        );
      }

      // Departamentul trebuie păstrat.
      if (
        (source.departmentId ?? null) !== (destination.departmentId ?? null)
      ) {
        this.invalidate(
          "destination.departmentId",
          "Schimbarea responsabilului nu permite modificarea departamentului.",
        );
      }

      // Amplasamentul echipamentului trebuie păstrat.
      if ((source.locationId ?? null) !== (destination.locationId ?? null)) {
        this.invalidate(
          "destination.locationId",
          "Schimbarea responsabilului nu permite modificarea locației.",
        );
      }

      break;

    case "stockroomTransfer":
      if (
        source.kind !== "stockroom" ||
        destination.kind !== "stockroom" ||
        source.stockroomId === destination.stockroomId
      ) {
        this.invalidate(
          "destination",
          "Transferul necesită două gestiuni diferite.",
        );
      }
      break;

    case "locationTransfer":
      if (
        source.kind !== "employee" ||
        destination.kind !== "employee" ||
        source.employeeId !== destination.employeeId ||
        !source.locationId ||
        !destination.locationId ||
        source.locationId === destination.locationId ||
        source.projectId !== destination.projectId ||
        source.departmentId !== destination.departmentId
      ) {
        this.invalidate(
          "destination",
          "Transferul între locații trebuie să păstreze responsabilul, proiectul și departamentul.",
        );
      }
      break;

    case "projectTransfer":
      if (
        source.kind !== "employee" ||
        destination.kind !== "employee" ||
        source.employeeId !== destination.employeeId ||
        !source.projectId ||
        !destination.projectId ||
        source.projectId === destination.projectId ||
        source.departmentId !== destination.departmentId ||
        source.locationId !== destination.locationId
      ) {
        this.invalidate(
          "destination",
          "Transferul între proiecte trebuie să păstreze responsabilul, departamentul și locația.",
        );
      }
      break;
  }
});

// Verificăm proprietățile individuale ale echipamentelor
// în funcție de tipul procesului-verbal.
movementSchema.pre("validate", function () {
  if (!Array.isArray(this.items)) return;

  this.items.forEach((item, index) => {
    if (!item) {
      this.invalidate(`items.${index}`, "Echipamentul este invalid.");

      return;
    }

    // Fiecare echipament predat trebuie să aibă
    // un mod de alocare valid.
    if (
      this.type === "handover" &&
      item.assignmentMode !== "mobile" &&
      item.assignmentMode !== "fixed"
    ) {
      this.invalidate(
        `items.${index}.assignmentMode`,
        "Modul de alocare este obligatoriu la predare.",
      );
    }

    // Echipamentele returnate în gestiune nu mai au
    // un mod de alocare activ.
    if (this.type === "return" && item.assignmentMode != null) {
      this.invalidate(
        `items.${index}.assignmentMode`,
        "Echipamentul returnat nu poate avea o alocare activă.",
      );
    }

    // Transferul între gestiuni nu implică alocarea unui angajat.
    if (this.type === "stockroomTransfer" && item.assignmentMode != null) {
      this.invalidate(
        `items.${index}.assignmentMode`,
        "Transferul între gestiuni nu permite o alocare activă.",
      );
    }

    // Schimbarea responsabilului este permisă exclusiv
    // echipamentelor cu alocare fixă.
    if (this.type === "responsibilityTransfer") {
      // Verificăm situația echipamentului înainte de operațiune.
      if (item.snapshot?.assignmentMode !== "fixed") {
        this.invalidate(
          `items.${index}.snapshot.assignmentMode`,
          "Echipamentul trebuie să aibă alocare fixă înainte de schimbarea responsabilului.",
        );
      }

      // Prevenim modificarea modului de alocare.
      if (item.assignmentMode !== "fixed") {
        this.invalidate(
          `items.${index}.assignmentMode`,
          "Echipamentul trebuie să își păstreze alocarea fixă.",
        );
      }
    }

    // Fiecare echipament returnat necesită un status.
    if (this.type === "return" && !item.returnStatus) {
      this.invalidate(
        `items.${index}.returnStatus`,
        "Statusul echipamentului returnat este obligatoriu.",
      );
    }

    // Celelalte operațiuni nu acceptă proprietăți de retur.
    if (
      this.type !== "return" &&
      (item.returnStatus != null || item.defectReason != null)
    ) {
      this.invalidate(
        `items.${index}`,
        "Proprietățile de retur sunt permise exclusiv la retur.",
      );
    }
  });
});

// Index pentru afișarea cronologică a documentelor.
movementSchema.index({
  date: -1,
  _id: -1,
});

// Index pentru filtrarea după tipul operațiunii.
movementSchema.index({
  type: 1,
  date: -1,
});

// Index pentru istoricul unui echipament.
movementSchema.index({
  "items.equipmentId": 1,
  date: -1,
});

// Reutilizăm modelul existent în timpul reîncărcării Next.js.
const MovementModel =
  (models.Movement as Model<MovementDocument> | undefined) ??
  model<MovementDocument>("Movement", movementSchema);

export default MovementModel;

import type { MovementType } from "@/features/movements/types/movement.type";

import type {
  MovementFieldConfig,
  MovementPartyConfig,
  MovementFormConfig,
  MovementEquipmentTableConfig,
} from "@/features/movements/types/movementFormConfig.type";

// Generăm configurația unui câmp editabil.
function editable(label: string, required = true): MovementFieldConfig {
  return {
    label,
    mode: "editable",
    required,
  };
}

// Generăm configurația unui câmp completat automat.
function readOnly(label: string): MovementFieldConfig {
  return {
    label,
    mode: "readonly",
    required: false,
  };
}

// Generăm configurația unui câmp ascuns.
function hidden(): MovementFieldConfig {
  return {
    label: "",
    mode: "hidden",
    required: false,
  };
}

// Configurația unei gestiuni sursă sau destinație.
function stockroomParty(title: string, label: string): MovementPartyConfig {
  return {
    title,

    fields: {
      stockroomId: editable(label),
      employeeId: hidden(),
      projectId: hidden(),
      departmentId: readOnly("Departament"),
      locationId: readOnly("Locație"),
    },
  };
}

// Configurația angajatului care predă echipamentele.
function employeeSource(title: string, label: string): MovementPartyConfig {
  return {
    title,

    fields: {
      employeeId: editable(label),
      stockroomId: hidden(),
      projectId: editable("Proiect sursă"),
      departmentId: readOnly("Departament"),
      locationId: readOnly("Locație"),
    },
  };
}

// Configurația angajatului care primește echipamentele.
function employeeDestination(
  title: string,
  label: string,
): MovementPartyConfig {
  return {
    title,

    fields: {
      employeeId: editable(label),
      stockroomId: hidden(),
      projectId: editable("Proiect"),
      departmentId: editable("Departament"),
      locationId: editable("Locație"),
    },
  };
}

// Configurația standard a tabelului de echipamente.
const STANDARD_EQUIPMENT_TABLE: MovementEquipmentTableConfig = {
  showCondition: true,
  showReturnStatus: false,
  showDefectReason: false,
  showNotes: true,
};

// Configurația tabelului pentru retururi.
const RETURN_EQUIPMENT_TABLE: MovementEquipmentTableConfig = {
  ...STANDARD_EQUIPMENT_TABLE,
  showReturnStatus: true,
  showDefectReason: true,
};

// Configurațiile formularelor pentru fiecare tip de mișcare.
export const MOVEMENT_FORM_CONFIG: Record<MovementType, MovementFormConfig> = {
  // Predarea echipamentelor între două persoane.
  handover: {
    // Persoana care efectuează predarea.
    source: {
      title: "Informații predător",

      fields: {
        employeeId: editable("Predat de"),
        stockroomId: hidden(),
        projectId: hidden(),
        departmentId: hidden(),
        locationId: hidden(),
      },
    },

    // Primitorul și proiectul în care va utiliza echipamentele.
    destination: {
      title: "Informații primitor",

      fields: {
        employeeId: editable("Primitor"),
        stockroomId: hidden(),
        projectId: editable("Proiect"),
        departmentId: hidden(),
        locationId: hidden(),
      },
    },

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },

  // Retur de la un angajat către o gestiune.
  return: {
    source: employeeSource("Informații predător", "Predat de"),

    destination: stockroomParty("Gestiune destinație", "Gestiune destinație"),

    equipmentTable: RETURN_EQUIPMENT_TABLE,
  },

  // Transfer direct între doi angajați.
  employeeTransfer: {
    source: employeeSource("Angajat sursă", "Predat de"),

    destination: employeeDestination("Angajat destinație", "Primit de"),

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },

  // Transfer între două gestiuni.
  stockroomTransfer: {
    source: stockroomParty("Gestiune sursă", "Gestiune sursă"),

    destination: stockroomParty("Gestiune destinație", "Gestiune destinație"),

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },

  // Schimbarea locației cu păstrarea responsabilului.
  locationTransfer: {
    source: {
      title: "Locație sursă",

      fields: {
        employeeId: editable("Responsabil"),
        stockroomId: hidden(),
        projectId: editable("Proiect"),
        departmentId: readOnly("Departament"),
        locationId: editable("Locație actuală"),
      },
    },

    destination: {
      title: "Locație destinație",

      fields: {
        employeeId: readOnly("Responsabil"),
        stockroomId: hidden(),
        projectId: readOnly("Proiect"),
        departmentId: readOnly("Departament"),
        locationId: editable("Locație nouă"),
      },
    },

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },

  // Schimbarea proiectului cu păstrarea responsabilului.
  projectTransfer: {
    source: {
      title: "Proiect sursă",

      fields: {
        employeeId: editable("Responsabil"),
        stockroomId: hidden(),
        projectId: editable("Proiect actual"),
        departmentId: readOnly("Departament"),
        locationId: readOnly("Locație"),
      },
    },

    destination: {
      title: "Proiect destinație",

      fields: {
        employeeId: readOnly("Responsabil"),
        stockroomId: hidden(),
        projectId: editable("Proiect nou"),
        departmentId: readOnly("Departament"),
        locationId: readOnly("Locație"),
      },
    },

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },

  // Schimbarea responsabilului fără modificarea amplasamentului.
  responsibilityTransfer: {
    source: employeeSource("Responsabil actual", "Predat de"),

    destination: {
      title: "Responsabil nou",

      fields: {
        employeeId: editable("Primit de"),
        stockroomId: hidden(),
        projectId: readOnly("Proiect"),
        departmentId: readOnly("Departament"),
        locationId: readOnly("Locație"),
      },
    },

    equipmentTable: STANDARD_EQUIPMENT_TABLE,
  },
};

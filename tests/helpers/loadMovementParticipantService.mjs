import { loadModule } from "./loadModule.mjs";

// Încărcăm serviciul participanților folosind servicii simulate,
// fără conexiune la MongoDB.
export function loadMovementParticipantService({
  employees = [],
  projects = [],
  departments = [],
  locations = [],
  stockrooms = [],
  employeeError = null,
  projectError = null,
  departmentError = null,
  locationError = null,
  stockroomError = null,
} = {}) {
  // Memorăm apelurile pentru verificarea identificatorilor
  // și a sesiunilor transmise serviciilor.
  const calls = {
    employees: [],
    projects: [],
    departments: [],
    locations: [],
    stockrooms: [],
  };

  // Încărcăm clasa reală de erori a modulului Mișcări.
  const movementError = loadModule(
    "src/features/movements/server/errors/MovementError.ts",
  );

  // Simulăm clasa de erori a modulului Gestiuni.
  class StockError extends Error {}

  // Simulăm serviciul angajaților.
  const employeeService = {
    async readEmployeeById(id, session) {
      calls.employees.push({ id, session });

      if (employeeError) {
        throw employeeError;
      }

      return employees.find((employee) => employee.id === id) ?? null;
    },
  };

  // Simulăm serviciul proiectelor.
  const projectService = {
    async readProjectById(id, session) {
      calls.projects.push({ id, session });

      if (projectError) {
        throw projectError;
      }

      return projects.find((project) => project.id === id) ?? null;
    },
  };

  // Simulăm serviciul departamentelor.
  const departmentService = {
    async getDepartment(id, session) {
      calls.departments.push({ id, session });

      if (departmentError) {
        throw departmentError;
      }

      return departments.find((department) => department.id === id) ?? null;
    },
  };

  // Simulăm serviciul locațiilor.
  const locationService = {
    async getLocation(id, session) {
      calls.locations.push({ id, session });

      if (locationError) {
        throw locationError;
      }

      return locations.find((location) => location.id === id) ?? null;
    },
  };

  // Simulăm serviciul gestiunilor și verificarea accesului.
  const stockroomService = {
    StockError,

    async managedRoom(actor, id, session) {
      calls.stockrooms.push({ actor, id, session });

      if (stockroomError) {
        throw stockroomError;
      }

      const stockroom = stockrooms.find((room) => room.id === id);

      // Reproducem regula de acces pentru administrator
      // și contul autorizat al gestiunii.
      if (
        !stockroom ||
        (actor.role !== "admin" && actor.id !== stockroom.accountId)
      ) {
        throw new StockError("Nu administrezi gestiunea selectată.");
      }

      return stockroom;
    },
  };

  // Încărcăm serviciul real cu dependențele simulate.
  const service = loadModule(
    "src/features/movements/server/services/movementParticipant.service.ts",
    {
      "@/features/movements/server/errors/MovementError": movementError,

      "@/features/employees/server/services/employeeService": employeeService,

      "@/features/projects/server/services/projectService": projectService,

      "@/features/departments/server/services/departmentService":
        departmentService,

      "@/features/locations/server/services/locationService": locationService,

      "@/features/stockrooms/server/services/stockroomService":
        stockroomService,
    },
  );

  // Expunem metodele serviciului și apelurile înregistrate.
  return {
    ...service,
    ...movementError,
    StockError,
    calls,
  };
}

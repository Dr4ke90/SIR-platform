import { testEntityIdLookup } from "../helpers/testEntityIdLookup.mjs";

// Verificăm configurarea căutării departamentelor.
testEntityIdLookup({
  repositoryPath:
    "src/features/departments/server/repositories/departmentRepo.ts",
  modelPath: "../models/department.model",
  functionName: "findDepartmentIdsByName",
  kind: "departments",
});

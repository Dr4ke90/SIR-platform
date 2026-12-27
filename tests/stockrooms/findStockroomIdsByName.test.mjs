import { testEntityIdLookup } from "../helpers/testEntityIdLookup.mjs";

// Verificăm configurarea căutării gestiunilor.
testEntityIdLookup({
  repositoryPath:
    "src/features/stockrooms/server/repositories/stockroomRepo.ts",
  modelPath: "../models/stockroom.model",
  functionName: "findStockroomIdsByName",
  kind: "stockrooms",
});

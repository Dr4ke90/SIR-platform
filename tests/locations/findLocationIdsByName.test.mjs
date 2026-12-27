import { testEntityIdLookup } from "../helpers/testEntityIdLookup.mjs";

// Verificăm configurarea căutării locațiilor.
testEntityIdLookup({
  repositoryPath:
    "src/features/locations/server/repositories/locationRepo.ts",
  modelPath: "../models/location.model",
  functionName: "findLocationIdsByName",
  kind: "locations",
});
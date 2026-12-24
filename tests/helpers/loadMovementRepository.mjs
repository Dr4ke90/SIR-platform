import { loadModule } from "./loadModule.mjs";

// Încărcăm repository-ul Mișcări folosind un model Mongoose
// simulat în memorie, fără conexiune la MongoDB.
export function loadMovementRepository({
  findOneResult = null,
  aggregateResult = [],
  saveError = null,
  findOneError = null,
  aggregateError = null,
} = {}) {
  // Memorăm apelurile pentru verificarea operațiilor
  // executate de repository.
  const calls = {
    save: [],
    findOne: [],
    aggregate: [],
  };

  // Simulăm modelul Mongoose și metodele utilizate
  // pentru salvarea și citirea documentelor.
  class MovementModel {
    constructor(data) {
      this.data = data;
    }

    // Simulăm salvarea unui proces-verbal.
    async save(options = {}) {
      calls.save.push({
        data: this.data,
        options,
      });

      if (saveError) {
        throw saveError;
      }

      return this;
    }

    // Simulăm căutarea unui document individual.
    static findOne(filter) {
      const call = {
        filter,
        select: undefined,
        session: undefined,
        lean: false,
        executed: false,
      };

      calls.findOne.push(call);

      // Reproducem înlănțuirea metodelor Mongoose.
      return {
        select(fields) {
          call.select = fields;
          return this;
        },

        session(value) {
          call.session = value;
          return this;
        },

        lean() {
          call.lean = true;
          return this;
        },

        async exec() {
          call.executed = true;

          if (findOneError) {
            throw findOneError;
          }

          return findOneResult;
        },
      };
    }

    // Simulăm executarea agregării MongoDB.
    static aggregate(pipeline) {
      const call = {
        pipeline,
        executed: false,
      };

      calls.aggregate.push(call);

      return {
        async exec() {
          call.executed = true;

          if (aggregateError) {
            throw aggregateError;
          }

          return aggregateResult;
        },
      };
    }
  }

  // Încărcăm implementarea reală a filtrelor.
  const movementFilter = loadModule(
    "src/features/movements/server/filters/buildMovementFilter.ts",
  );

  // Încărcăm implementarea reală a proiecției.
  const movementProjection = loadModule(
    "src/features/movements/server/projections/movementListProjection.ts",
  );

  // Încărcăm configurația tipurilor de mișcări.
  const movementTypes = loadModule(
    "src/features/movements/constants/movementTypes.ts",
  );

  // Încărcăm utilitarul pentru construirea agregării contoarelor.
  const lastSequencePipeline = loadModule(
    "src/infrastructure/counters/utils/buildLastSequencePipeline.ts",
  );

  // Încărcăm implementarea reală pentru determinarea ultimei secvențe.
  const lastSequence = loadModule(
    "src/infrastructure/counters/repositories/getLastSequence.ts",
    {
      "@/infrastructure/counters/utils/buildLastSequencePipeline":
        lastSequencePipeline,
    },
  );

  // Încărcăm repository-ul cu dependențele necesare.
  const repository = loadModule(
    "src/features/movements/server/repositories/movement.repository.ts",
    {
      "@/features/movements/server/models/movement.model": {
        __esModule: true,
        default: MovementModel,
      },

      "@/features/movements/server/filters/buildMovementFilter": movementFilter,

      "@/features/movements/server/projections/movementListProjection":
        movementProjection,

      "@/infrastructure/counters/repositories/getLastSequence": lastSequence,

      "@/features/movements/constants/movementTypes": movementTypes,
    },
  );

  // Expunem metodele repository-ului și apelurile înregistrate.
  return {
    ...repository,
    calls,
  };
}

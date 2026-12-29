// Simulăm un model Mongoose și memorăm interogările executate.
export function createFindModel(records = []) {
  const calls = [];

  const model = {
    find(filter, projection) {
      const call = {
        filter: structuredClone(filter),
        projection: structuredClone(projection),
        lean: false,
        exec: false,
      };

      calls.push(call);

      return {
        // Memorăm regulile de comparare solicitate.
        collation(options) {
          call.collation = structuredClone(options);
          return this;
        },

        // Memorăm limita maximă de documente.
        limit(value) {
          call.limit = value;
          return this;
        },

        // Simulăm returnarea obiectelor simple.
        lean() {
          call.lean = true;
          return this;
        },

        // Simulăm executarea interogării și aplicarea limitei.
        async exec() {
          call.exec = true;

          if (call.limit !== undefined) {
            return records.slice(0, call.limit);
          }

          return records;
        },
      };
    },
  };

  return { model, calls };
}

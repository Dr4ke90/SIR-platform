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
        lean() {
          call.lean = true;
          return this;
        },

        async exec() {
          call.exec = true;
          return records;
        },
      };
    },
  };

  return { model, calls };
}

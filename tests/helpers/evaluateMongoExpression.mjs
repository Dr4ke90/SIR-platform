// Evaluăm expresiile MongoDB utilizate în testele izolate.
// Implementăm exclusiv operatorii necesari aplicației,
// fără conectare la baza de date.
export function evaluateMongoExpression(expression, item, variables = {}) {
  // Păstrăm contextul documentului și variabilele locale
  // pentru evaluările recursive.
  const evaluate = (value) => evaluateMongoExpression(value, item, variables);

  // Rezolvăm referințele către variabilele locale MongoDB.
  if (typeof expression === "string" && expression.startsWith("$$")) {
    const name = expression.slice(2);

    if (!Object.hasOwn(variables, name)) {
      throw new Error(`Variabilă MongoDB necunoscută: ${name}`);
    }

    return variables[name];
  }

  // Rezolvăm referințele către proprietățile documentului.
  if (typeof expression === "string" && expression.startsWith("$")) {
    return item[expression.slice(1)];
  }

  // Evaluăm recursiv elementele unei liste.
  if (Array.isArray(expression)) {
    return expression.map(evaluate);
  }

  // Returnăm valorile constante.
  if (expression === null || typeof expression !== "object") {
    return expression;
  }

  // Operatorul $literal.
  // Returnăm valoarea fără interpretarea expresiei.
  if (Object.hasOwn(expression, "$literal")) {
    return expression.$literal;
  }

  // Operatorul $let.
  // Declarăm variabile locale disponibile în expresia internă.
  if (Object.hasOwn(expression, "$let")) {
    const { vars, in: innerExpression } = expression.$let;

    const localVariables = Object.fromEntries(
      Object.entries(vars).map(([name, value]) => [name, evaluate(value)]),
    );

    return evaluateMongoExpression(innerExpression, item, {
      ...variables,
      ...localVariables,
    });
  }

  // Operatorul $eq.
  // Comparăm valorile primitive evaluate.
  if (Object.hasOwn(expression, "$eq")) {
    const [left, right] = expression.$eq;

    return evaluate(left) === evaluate(right);
  }

  // Operatorul $switch.
  // Returnăm rezultatul primei ramuri valide.
  if (Object.hasOwn(expression, "$switch")) {
    const { branches } = expression.$switch;

    if (!Array.isArray(branches) || branches.length === 0) {
      throw new Error("Operatorul $switch necesită cel puțin o ramură.");
    }

    for (const branch of branches) {
      if (evaluate(branch.case)) {
        return evaluate(branch.then);
      }
    }

    // Utilizăm valoarea implicită dacă nicio condiție nu este validă.
    if (Object.hasOwn(expression.$switch, "default")) {
      return evaluate(expression.$switch.default);
    }

    throw new Error("Operatorul $switch nu are o ramură validă sau implicită.");
  }

  // Operatorul $ifNull.
  // Utilizăm valoarea alternativă când proprietatea lipsește.
  if (Object.hasOwn(expression, "$ifNull")) {
    const [value, fallback] = expression.$ifNull;

    return evaluate(value) ?? evaluate(fallback);
  }

  // Operatorul $cond.
  // Evaluăm condiția și ramura corespunzătoare.
  if (Object.hasOwn(expression, "$cond")) {
    const [condition, positive, negative] = expression.$cond;

    return evaluate(condition) ? evaluate(positive) : evaluate(negative);
  }

  // Operatorul $in.
  // Verificăm apartenența unei valori la o listă.
  if (Object.hasOwn(expression, "$in")) {
    const [value, values] = expression.$in;

    return evaluate(values).includes(evaluate(value));
  }

  // Operatorul $or.
  // Verificăm dacă cel puțin o condiție este adevărată.
  if (Object.hasOwn(expression, "$or")) {
    const conditions = expression.$or;

    if (!Array.isArray(conditions)) {
      throw new Error("Operatorul $or necesită o listă de condiții.");
    }

    return conditions.some((condition) => {
      const result = evaluate(condition);

      return (
        result !== false &&
        result !== null &&
        result !== undefined &&
        result !== 0
      );
    });
  }

  // Operatorul $regexMatch.
  // Simulăm verificarea expresiilor regulate utilizate
  // pentru identificarea prefixelor echipamentelor.
  if (Object.hasOwn(expression, "$regexMatch")) {
    const { input, regex, options } = expression.$regexMatch;

    const value = evaluate(input);

    if (typeof value !== "string") {
      throw new Error("Operatorul $regexMatch necesită o valoare textuală.");
    }

    return new RegExp(evaluate(regex), evaluate(options ?? "")).test(value);
  }

  // Operatorul $and.
  // Verificăm dacă toate condițiile sunt adevărate.
  if (Object.hasOwn(expression, "$and")) {
    const conditions = expression.$and;

    if (!Array.isArray(conditions)) {
      throw new Error("Operatorul $and necesită o listă de condiții.");
    }

    return conditions.every((condition) => {
      const result = evaluate(condition);

      return (
        result !== false &&
        result !== null &&
        result !== undefined &&
        result !== 0
      );
    });
  }

  // Operatorul $not.
  // Inversăm rezultatul unei singure condiții.
  if (Object.hasOwn(expression, "$not")) {
    const conditions = expression.$not;

    if (!Array.isArray(conditions) || conditions.length !== 1) {
      throw new Error("Operatorul $not necesită exact o condiție.");
    }

    const result = evaluate(conditions[0]);

    return (
      result === false ||
      result === null ||
      result === undefined ||
      result === 0
    );
  }

  // Respingem explicit operatorii care nu sunt încă implementați.
  throw new Error(`Operator MongoDB nesimulat: ${JSON.stringify(expression)}`);
}

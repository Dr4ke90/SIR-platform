/**
 * Construiește o expresie MongoDB pentru sortarea
 * valorilor conform unei ordini personalizate.
 */
export function buildSortPriorityExpression<TExpression>(
  expression: TExpression,
  order: Readonly<Record<string, number>>,
) {
  const entries = Object.entries(order);

  // MongoDB necesită cel puțin o ramură pentru $switch.
  if (entries.length === 0) {
    throw new Error("Ordinea de sortare nu poate fi goală.");
  }

  // Valorile necunoscute primesc ultima prioritate
  // în cazul sortării ascendente.
  const defaultPriority = Math.max(...Object.values(order)) + 1;

  return {
    $let: {
      // Evaluăm expresia o singură dată pentru fiecare document.
      vars: {
        sortValue: expression,
      },

      in: {
        $switch: {
          // Construim regulile de prioritate din configurație.
          branches: entries.map(([value, priority]) => ({
            case: {
              $eq: ["$$sortValue", { $literal: value }],
            },
            then: priority,
          })),

          default: defaultPriority,
        },
      },
    },
  };
}

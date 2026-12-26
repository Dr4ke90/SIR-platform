// Eroare specifică interogărilor listei de echipamente.
// Permite identificarea parametrului invalid și transmiterea
// unui mesaj controlat către interfață.
export class EquipmentQueryError extends Error {
  readonly statusCode: number;

  readonly field?: string;

  constructor(message: string, statusCode: number = 400, field?: string) {
    super(message);

    this.name = "EquipmentQueryError";
    this.statusCode = statusCode;
    this.field = field;
  }
}

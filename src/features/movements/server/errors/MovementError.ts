// Eroare specifică operațiunilor din modulul Mișcări.
export class MovementError extends Error {
  readonly status: number;
  readonly field?: string;

  constructor(message: string, status: number = 400, field?: string) {
    super(message);

    this.name = "MovementError";
    this.status = status;
    this.field = field;
  }
}

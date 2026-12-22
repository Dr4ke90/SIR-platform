// Contor utilizat pentru numerotarea automată a documentelor.
export interface CounterDocument {
  _id: string;
  sequence: number;
  createdAt: Date;
  updatedAt: Date;
}

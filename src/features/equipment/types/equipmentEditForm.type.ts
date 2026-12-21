// Structura formularului de editare a unui echipament.
export interface EquipmentEditForm {
  // Identificare.
  type: string;
  model: string;
  series: string;
  config: string;

  // Informații financiare.
  price: number | null;

  // Observații.
  notes: string;
}

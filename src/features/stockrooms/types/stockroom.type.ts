type Option = { id: string; name: string };

export type Change = {
  at: string;
  actor: string;
  previous: string;
  manager: string;
  account: string;
  reason: string;
};
export type Stockroom = Option & {
  managerId: string;
  accountId?: string;
  locationId: string;
  departmentId: string;
  history?: Change[];
  authorized: boolean;
};

// Reprezentarea minimală a gestiunii pentru identificarea
// departamentului și locației asociate echipamentelor.
export type StockroomPlacement = Pick<Stockroom, "id" | "name"> & {
  departmentId?: string | null;
  locationId?: string | null;
};

export type StockroomInput = {
  name?: string;
  departmentId?: string;
  locationId?: string;
  managerId: string;
  accountId: string;
  previous?: string;
  previousAccount?: string;
  reason?: string;
};

// Proprietățile permise la editarea inline a gestiunii.
export type UpdateStockroomDetailsInput = {
  action: "updateDetails";
  name: string;
  departmentId: string;
  locationId: string;
};

// Operațiunile acceptate la actualizarea unei gestiuni.
export type UpdateStockroomInput = StockroomInput | UpdateStockroomDetailsInput;

// Parametrii necesari actualizării unei gestiuni.
export interface UpdateStockroomParams {
  id: string;
  payload: UpdateStockroomInput;
}

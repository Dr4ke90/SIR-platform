type Option = { id: string; name: string };
export type Change = { at: string; actor: string; previous: string; manager: string; account: string; reason: string };
export type Stockroom = Option & {
  managerId: string; accountId?: string; locationId: string; departmentId: string;
  history?: Change[]; authorized: boolean;
};

export type StockroomInput = {
  name?: string; departmentId?: string; locationId?: string;
  managerId: string; accountId: string; previous?: string; previousAccount?: string; reason?: string;
};

export interface HandoverSheet {
  id: string;
  date: Date | string;
  createdBy: string;
  stockroomId?: string; departmentId?: string; locationId?: string; defects?: string[]; reason?: string;
  projectId: string;
  department: string;
  handoverPersonId: string;
  recipientPersonId: string;
  eqList: string[];
  filePreview: boolean | undefined;
}

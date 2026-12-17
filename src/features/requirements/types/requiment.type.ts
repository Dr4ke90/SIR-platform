import { RequirementStatus } from "@/features/requirements/types/requirementStatus";
import { ResourceType } from "@/features/requirements/types/resource.type";

export interface Requirement {
  id: string;
  date: Date | string;
  createdAt: Date | string;
  createdBy: string;
  totalCollectedPrice: number | string;
  projectId: string;
  status: RequirementStatus;
  items: ResourceType[];
  filePreview: boolean;
}

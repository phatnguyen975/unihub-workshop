import type {
  AssignedWorkshopDetail,
  AssignedWorkshopsPage,
  AssignedWorkshopsQuery,
} from "../model/workshopTypes";

export interface WorkshopsService {
  listAssigned(query: AssignedWorkshopsQuery): Promise<AssignedWorkshopsPage>;
  getAssignedDetail(workshopId: string): Promise<AssignedWorkshopDetail>;
}

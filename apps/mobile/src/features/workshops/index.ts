export {
  WorkshopsProvider,
  useWorkshopsServices,
  type WorkshopsContextValue,
} from "./services/WorkshopsProvider";
export type { WorkshopsService } from "./services/workshopsService";
export type {
  AssignedWorkshopDetail,
  AssignedWorkshopsPage,
  AssignedWorkshopsQuery,
  AssignedWorkshopSummary,
  WorkshopFilterPreset,
  WorkshopFilterState,
  WorkshopSpeaker,
  WorkshopStatus,
} from "./model/workshopTypes";
export {
  useAssignedWorkshops,
  type UseAssignedWorkshopsResult,
} from "./services/useAssignedWorkshops";
export {
  useAssignedWorkshopDetail,
  type UseAssignedWorkshopDetailResult,
} from "./services/useAssignedWorkshopDetail";
export {
  AssignedWorkshopsScreen,
  type AssignedWorkshopsScreenProps,
} from "./screens/AssignedWorkshopsScreen";
export {
  WorkshopWorkspaceScreen,
  type WorkshopWorkspaceScreenProps,
} from "./screens/WorkshopWorkspaceScreen";

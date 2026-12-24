export { WorkshopDiscovery } from "./ui/WorkshopDiscovery";
export { StaffWorkshopListPage } from "./ui/staff/StaffWorkshopListPage";
export { StaffWorkshopDetailPage } from "./ui/staff/StaffWorkshopDetailPage";
export { AdminWorkshopListPage } from "./ui/admin/AdminWorkshopListPage";
export { AdminWorkshopDetailPage } from "./ui/admin/AdminWorkshopDetailPage";
export { WorkshopDraftEditorPage } from "./ui/admin/WorkshopDraftEditorPage";
export {
  DeleteDraftDialog,
  type DeleteDraftTarget,
} from "./ui/admin/DeleteDraftDialog";
export {
  PublishWorkshopDialog,
  type PublishWorkshopTarget,
} from "./ui/admin/PublishWorkshopDialog";
export {
  RescheduleWorkshopDialog,
  type RescheduleWorkshopTarget,
} from "./ui/admin/RescheduleWorkshopDialog";
export {
  CancelWorkshopDialog,
  type CancelWorkshopTarget,
} from "./ui/admin/CancelWorkshopDialog";
export { AssignedStaffSection } from "./ui/admin/AssignedStaffSection";
export { AssignStaffDialog } from "./ui/admin/AssignStaffDialog";
export { RevokeStaffDialog } from "./ui/admin/RevokeStaffDialog";
export { createWorkshopService } from "./data/mock/service";
export type { WorkshopListResult, WorkshopService } from "./services/contract";
export type {
  AdminSpeaker,
  AdminWorkshopDetail,
  AdminWorkshopListQuery,
  AdminWorkshopSort,
  AdminWorkshopStatus,
  AdminWorkshopSummary,
  AssignedStaffItem,
  AvailableStaffItem,
  CancelWorkshopInput,
  DraftFormValues,
  DraftValidationErrors,
  ListAssignedStaffQuery,
  ListAvailableStaffQuery,
  MediaAssetType,
  SaveDraftInput,
  SaveDraftSpeakerInput,
  SupportedCurrency,
  UploadedMedia,
  WorkshopPriceType,
} from "./model/admin";
export type {
  BrochureFileValidationError,
  BrochureSummaryEvent,
  BrochureSummaryJob,
  BrochureSummaryStatus,
  BrochureUploadAccepted,
} from "./model/brochure";
export type {
  AdminWorkshopDetailResult,
  AdminWorkshopErrorCode,
  AdminWorkshopListResult,
  AdminWorkshopService,
  AssignStaffResult,
  CancelWorkshopResult,
  DeleteDraftResult,
  GetBrochureSummaryResult,
  ListAssignedStaffResult,
  ListAvailableStaffResult,
  RescheduleWorkshopResult,
  RevokeStaffResult,
  SaveDraftResult,
  UploadBrochureResult,
  UploadMediaResult,
} from "./services/adminContract";
export type {
  StaffAssignedWorkshopDetail,
  StaffAssignedWorkshopItem,
  StaffAssignedWorkshopSpeaker,
  StaffAssignedWorkshopStatus,
  StaffAttendanceSnapshot,
  StaffWorkshopListQuery,
} from "./model/staff";
export type {
  StaffAttendanceSnapshotResult,
  StaffWorkshopDetailResult,
  StaffWorkshopErrorCode,
  StaffWorkshopErrorResult,
  StaffWorkshopListResult,
  StaffWorkshopService,
} from "./services/staffContract";

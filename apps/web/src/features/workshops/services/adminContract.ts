import type {
  AdminWorkshopDetail,
  AdminWorkshopListQuery,
  AdminWorkshopSummary,
  AssignedStaffItem,
  AvailableStaffItem,
  CancelWorkshopInput,
  ListAssignedStaffQuery,
  ListAvailableStaffQuery,
  MediaAssetType,
  RescheduleWorkshopInput,
  SaveDraftInput,
  UpdatePublishedWorkshopInput,
  UploadedMedia,
} from "../model/admin";
import type {
  BrochureSummaryJob,
  BrochureUploadAccepted,
} from "../model/brochure";

export type AdminWorkshopErrorCode =
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "invalid-id"
  | "bad-request"
  | "conflict"
  | "validation"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type AdminWorkshopListResult =
  | {
      ok: true;
      items: AdminWorkshopSummary[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
    };

export type AdminWorkshopDetailResult =
  | { ok: true; workshop: AdminWorkshopDetail }
  | { ok: false; code: AdminWorkshopErrorCode; detail?: string };

export type SaveDraftResult =
  | { ok: true; workshop: AdminWorkshopDetail; created: boolean }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
      conflictReason?: "version" | "status" | "unknown";
    };

export type DeleteDraftResult =
  { ok: true } | { ok: false; code: AdminWorkshopErrorCode; detail?: string };

export type UploadMediaResult =
  | { ok: true; media: UploadedMedia }
  | { ok: false; code: AdminWorkshopErrorCode; detail?: string };

export type PublishWorkshopResult =
  | { ok: true; workshop: AdminWorkshopDetail }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type UpdatePublishedWorkshopResult =
  | { ok: true; workshop: AdminWorkshopDetail }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type RescheduleWorkshopResult =
  | { ok: true; workshop: AdminWorkshopDetail }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type CancelWorkshopResult =
  | { ok: true; workshop: AdminWorkshopDetail }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type ListAssignedStaffResult =
  | {
      ok: true;
      items: AssignedStaffItem[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
    };

export type ListAvailableStaffResult =
  | {
      ok: true;
      items: AvailableStaffItem[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type AssignStaffResult =
  | {
      ok: true;
      workshopId: string;
      assignedStaffs: AssignedStaffItem[];
    }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type RevokeStaffResult =
  | { ok: true }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type UploadBrochureResult =
  | { ok: true; job: BrochureUploadAccepted }
  | {
      ok: false;
      code: AdminWorkshopErrorCode;
      detail?: string;
      validationErrors?: string[];
    };

export type GetBrochureSummaryResult =
  | { ok: true; job: BrochureSummaryJob }
  | { ok: false; code: AdminWorkshopErrorCode; detail?: string };

export interface AdminWorkshopService {
  list(
    query: AdminWorkshopListQuery,
    signal?: AbortSignal,
  ): Promise<AdminWorkshopListResult>;
  get(id: string, signal?: AbortSignal): Promise<AdminWorkshopDetailResult>;
  saveDraft(input: SaveDraftInput): Promise<SaveDraftResult>;
  deleteDraft(id: string): Promise<DeleteDraftResult>;
  uploadMedia(
    file: File,
    type: MediaAssetType,
    signal?: AbortSignal,
  ): Promise<UploadMediaResult>;
  publish(id: string, version: number): Promise<PublishWorkshopResult>;
  updatePublished(
    input: UpdatePublishedWorkshopInput,
  ): Promise<UpdatePublishedWorkshopResult>;
  reschedule(input: RescheduleWorkshopInput): Promise<RescheduleWorkshopResult>;
  cancel(input: CancelWorkshopInput): Promise<CancelWorkshopResult>;
  listAssignedStaff(
    workshopId: string,
    query?: ListAssignedStaffQuery,
    signal?: AbortSignal,
  ): Promise<ListAssignedStaffResult>;
  listAvailableStaff(
    workshopId: string,
    query?: ListAvailableStaffQuery,
    signal?: AbortSignal,
  ): Promise<ListAvailableStaffResult>;
  assignStaff(
    workshopId: string,
    staffUserIds: string[],
  ): Promise<AssignStaffResult>;
  revokeStaff(workshopId: string, userId: string): Promise<RevokeStaffResult>;
  uploadBrochure(
    workshopId: string,
    file: File,
    signal?: AbortSignal,
  ): Promise<UploadBrochureResult>;
  getBrochureSummaryJob(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<GetBrochureSummaryResult>;
}

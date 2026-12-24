import type {
  StaffAssignedWorkshopDetail,
  StaffAssignedWorkshopItem,
  StaffAttendanceSnapshot,
  StaffWorkshopListQuery,
} from "../model/staff";

export type StaffWorkshopErrorCode =
  | "bad-request"
  | "invalid-id"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "rate-limited"
  | "offline"
  | "unavailable";

export interface StaffWorkshopErrorResult {
  kind: "error";
  code: StaffWorkshopErrorCode;
  retryAfterSeconds?: number;
}

export type StaffWorkshopListResult =
  | {
      kind: "ok";
      items: StaffAssignedWorkshopItem[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | StaffWorkshopErrorResult;

export type StaffWorkshopDetailResult =
  | {
      kind: "ok";
      workshop: StaffAssignedWorkshopDetail;
    }
  | StaffWorkshopErrorResult;

export type StaffAttendanceSnapshotResult =
  | {
      kind: "ok";
      snapshot: StaffAttendanceSnapshot;
    }
  | StaffWorkshopErrorResult;

export interface StaffWorkshopService {
  listAssigned(
    query: StaffWorkshopListQuery,
    signal?: AbortSignal,
  ): Promise<StaffWorkshopListResult>;
  getAssignedDetail(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<StaffWorkshopDetailResult>;
  getAttendanceSnapshot(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<StaffAttendanceSnapshotResult>;
}

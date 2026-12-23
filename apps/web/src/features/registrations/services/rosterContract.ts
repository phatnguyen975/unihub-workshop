import type {
  AttendeeRosterItem,
  RegistrationUpdatedEvent,
  RosterStatusFilter,
  RosterStreamState,
  WorkshopRegistrationSummary,
} from "../model/roster";

export type RegistrationRosterErrorCode =
  | "invalid-id"
  | "invalid-cursor"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "validation"
  | "rate-limited"
  | "offline"
  | "unavailable";

export interface RosterQuery {
  status?: RosterStatusFilter;
  cursor?: string;
  size?: number;
}

export type RosterSummaryResult =
  | { ok: true; summary: WorkshopRegistrationSummary }
  | { ok: false; code: RegistrationRosterErrorCode; detail?: string };

export type RosterListResult =
  | {
      ok: true;
      items: AttendeeRosterItem[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | { ok: false; code: RegistrationRosterErrorCode; detail?: string };

export interface RosterStreamHandlers {
  onEvent: (event: RegistrationUpdatedEvent) => void;
  onStateChange: (state: RosterStreamState) => void;
}

export interface RegistrationRosterService {
  getSummary(
    workshopId: string,
    signal?: AbortSignal,
  ): Promise<RosterSummaryResult>;
  getRoster(
    workshopId: string,
    query?: RosterQuery,
    signal?: AbortSignal,
  ): Promise<RosterListResult>;
  subscribeUpdates(
    workshopId: string,
    handlers: RosterStreamHandlers,
    signal: AbortSignal,
  ): void;
}

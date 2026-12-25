export type WorkshopStatus = "PUBLISHED" | "COMPLETED";

export type WorkshopFilterPreset =
  "upcoming" | "today" | "published" | "completed" | "all";

export interface WorkshopFilterState {
  readonly preset: WorkshopFilterPreset;
  readonly search: string;
}

export interface AssignedWorkshopsQuery {
  readonly cursor?: string;
  readonly size: number;
  readonly status?: WorkshopStatus;
  readonly from?: string;
  readonly to?: string;
  readonly q?: string;
}

export interface AssignedWorkshopSummary {
  readonly id: string;
  readonly title: string;
  readonly slug: string;
  readonly description?: string;
  readonly coverImageUrl?: string;
  readonly location: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly timezone?: string;
  readonly status: WorkshopStatus;
  readonly organizationName: string;
  readonly assignedAt: string;
}

export interface WorkshopSpeaker {
  readonly id: string;
  readonly name: string;
  readonly bio?: string;
  readonly avatarUrl?: string;
  readonly linkedinUrl?: string;
  readonly email: string;
  readonly sortOrder: number;
}

export interface AssignedWorkshopDetail extends AssignedWorkshopSummary {
  readonly capacity: number;
  readonly speakers: readonly WorkshopSpeaker[];
}

export interface CursorPageMeta {
  readonly nextCursor?: string | null;
  readonly hasMore: boolean;
}

export interface AssignedWorkshopsPage {
  readonly items: readonly AssignedWorkshopSummary[];
  readonly cursor: CursorPageMeta;
}

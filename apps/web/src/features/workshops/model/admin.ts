import { z } from "zod";

export const ADMIN_WORKSHOP_STATUSES = [
  "DRAFT",
  "PUBLISHED",
  "COMPLETED",
  "CANCELED",
] as const;

export type AdminWorkshopStatus = (typeof ADMIN_WORKSHOP_STATUSES)[number];

export const WORKSHOP_PRICE_TYPES = ["FREE", "PAID"] as const;

export type WorkshopPriceType = (typeof WORKSHOP_PRICE_TYPES)[number];

export const ADMIN_WORKSHOP_SORTS = [
  "createdAt,desc",
  "createdAt,asc",
  "startsAt,asc",
  "startsAt,desc",
  "capacity,asc",
  "capacity,desc",
  "price,asc",
  "price,desc",
] as const;

export type AdminWorkshopSort = (typeof ADMIN_WORKSHOP_SORTS)[number];

export const DEFAULT_ADMIN_SORT: AdminWorkshopSort = "createdAt,desc";
export const DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";
export const SUPPORTED_CURRENCIES = ["USD", "VND"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const MAX_SPEAKERS = 10;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
] as const;

export type MediaAssetType = "COVER_IMAGE" | "SPEAKER_AVATAR";

export interface AdminSpeaker {
  id?: string;
  name: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  linkedinUrl: string | null;
  sortOrder: number;
}

export interface AdminWorkshopSummary {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  coverImageUrl: string | null;
  location: string | null;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  capacity: number | null;
  price: number;
  currency: string;
  status: AdminWorkshopStatus;
  version: number;
  speakerCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminWorkshopDetail {
  id: string;
  organizationId: string;
  title: string;
  slug: string;
  description: string | null;
  coverImageUrl: string | null;
  location: string | null;
  timezone: string;
  startsAt: string | null;
  endsAt: string | null;
  capacity: number | null;
  price: number;
  currency: string;
  status: AdminWorkshopStatus;
  version: number;
  publishedAt: string | null;
  canceledAt: string | null;
  createdAt: string;
  updatedAt: string;
  speakers: AdminSpeaker[];
}

export interface AdminWorkshopListQuery {
  status?: AdminWorkshopStatus;
  priceType?: WorkshopPriceType;
  q?: string;
  from?: string;
  to?: string;
  sort?: AdminWorkshopSort;
  cursor?: string | null;
  size?: number;
}

export interface SaveDraftSpeakerInput {
  name: string;
  email: string;
  bio?: string | null;
  avatarUrl?: string | null;
  linkedinUrl?: string | null;
  sortOrder: number;
}

export interface SaveDraftInput {
  id?: string;
  version?: number;
  title: string;
  description?: string | null;
  coverImageUrl?: string | null;
  location?: string | null;
  timezone?: string;
  startsAt?: string | null;
  endsAt?: string | null;
  capacity?: number | null;
  price?: number;
  currency?: string;
  speakers: SaveDraftSpeakerInput[];
}

export interface UploadedMedia {
  url: string;
  fileKey: string;
  type: MediaAssetType;
  size: number;
  contentType: string;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value.trim());
}

export function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function parseAdminStatusParam(
  value: string | null,
): AdminWorkshopStatus | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  return (ADMIN_WORKSHOP_STATUSES as readonly string[]).includes(upper)
    ? (upper as AdminWorkshopStatus)
    : undefined;
}

export function parsePriceTypeParam(
  value: string | null,
): WorkshopPriceType | undefined {
  if (!value) return undefined;
  const upper = value.trim().toUpperCase();
  return (WORKSHOP_PRICE_TYPES as readonly string[]).includes(upper)
    ? (upper as WorkshopPriceType)
    : undefined;
}

export function parseAdminSortParam(value: string | null): AdminWorkshopSort {
  if (!value) return DEFAULT_ADMIN_SORT;
  const trimmed = value.trim();
  return (ADMIN_WORKSHOP_SORTS as readonly string[]).includes(trimmed)
    ? (trimmed as AdminWorkshopSort)
    : DEFAULT_ADMIN_SORT;
}

export function normalizeAdminSearchQuery(
  value: string | null,
): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim().slice(0, 100);
  return trimmed.length > 0 ? trimmed : undefined;
}

export function mergeWorkshopsById(
  existing: AdminWorkshopSummary[],
  incoming: AdminWorkshopSummary[],
): AdminWorkshopSummary[] {
  const seen = new Set(existing.map((item) => item.id));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      merged.push(item);
    }
  }
  return merged;
}

export type ImageValidationError = "invalid-type" | "too-large" | "empty";

export function validateImageFile(file: File): ImageValidationError | null {
  if (file.size <= 0) return "empty";
  if (file.size > MAX_IMAGE_BYTES) return "too-large";
  const mime = file.type.toLowerCase();
  if (!(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime)) {
    return "invalid-type";
  }
  return null;
}

const optionalUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => v === "" || isSafeHttpUrl(v), {
    message: "invalid-url",
  });

export const speakerDraftSchema = z.object({
  name: z.string().trim().min(1, "required").max(200, "max-length"),
  email: z.string().trim().min(1, "required").email("invalid-email").max(255),
  bio: z.string().trim().max(2000, "max-length").optional().default(""),
  avatarUrl: optionalUrlSchema.optional().default(""),
  linkedinUrl: optionalUrlSchema.optional().default(""),
});

export interface DraftValidationErrors {
  title?: string;
  description?: string;
  coverImageUrl?: string;
  location?: string;
  timezone?: string;
  startsAt?: string;
  endsAt?: string;
  capacity?: string;
  price?: string;
  currency?: string;
  speakers?: string;
  speakerFields?: Record<number, Record<string, string>>;
}

export interface DraftFormValues {
  title: string;
  description: string;
  coverImageUrl: string;
  location: string;
  timezone: string;
  startsAt: string;
  endsAt: string;
  capacity: string;
  price: string;
  currency: string;
  speakers: {
    name: string;
    email: string;
    bio: string;
    avatarUrl: string;
    linkedinUrl: string;
  }[];
}

export function validateDraftForm(
  values: DraftFormValues,
): DraftValidationErrors {
  const errors: DraftValidationErrors = {};

  const title = values.title.trim();
  if (!title) errors.title = "required";
  else if (title.length > 255) errors.title = "max-length";

  if (values.description.trim().length > 5000) {
    errors.description = "max-length";
  }

  const cover = values.coverImageUrl.trim();
  if (cover && (cover.length > 2048 || !isSafeHttpUrl(cover))) {
    errors.coverImageUrl = "invalid-url";
  }

  if (values.location.trim().length > 255) {
    errors.location = "max-length";
  }

  const tz = values.timezone.trim();
  if (tz.length > 64) {
    errors.timezone = "max-length";
  }

  const startsAtRaw = values.startsAt.trim();
  const endsAtRaw = values.endsAt.trim();
  const startsDate = startsAtRaw ? new Date(startsAtRaw) : null;
  const endsDate = endsAtRaw ? new Date(endsAtRaw) : null;

  if (startsDate && Number.isNaN(startsDate.getTime())) {
    errors.startsAt = "invalid-date";
  }
  if (endsDate && Number.isNaN(endsDate.getTime())) {
    errors.endsAt = "invalid-date";
  }
  if (
    startsDate &&
    endsDate &&
    !Number.isNaN(startsDate.getTime()) &&
    !Number.isNaN(endsDate.getTime()) &&
    endsDate.getTime() <= startsDate.getTime()
  ) {
    errors.endsAt = "ends-before-starts";
  }

  const capacityRaw = values.capacity.trim();
  if (capacityRaw) {
    const cap = Number(capacityRaw);
    if (!Number.isInteger(cap) || cap < 1 || cap > 1_000_000) {
      errors.capacity = "invalid-capacity";
    }
  }

  const priceRaw = values.price.trim();
  if (priceRaw) {
    const num = Number(priceRaw);
    if (!Number.isFinite(num) || num < 0 || num > 99_999_999.99) {
      errors.price = "invalid-price";
    } else if (!/^\d+(\.\d{1,2})?$/.test(priceRaw)) {
      errors.price = "invalid-price-decimals";
    }
  }

  const currency = values.currency.trim().toUpperCase();
  if (currency && !/^[A-Z]{3}$/.test(currency)) {
    errors.currency = "invalid-currency";
  }

  if (values.speakers.length > MAX_SPEAKERS) {
    errors.speakers = "max-speakers";
  } else if (values.speakers.length > 0) {
    if (!startsAtRaw || !endsAtRaw) {
      errors.speakers = "schedule-required";
    }
    const seenEmails = new Set<string>();
    const speakerFields: Record<number, Record<string, string>> = {};
    values.speakers.forEach((speaker, index) => {
      const parsed = speakerDraftSchema.safeParse(speaker);
      const fieldErrors: Record<string, string> = {};
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const key = String(issue.path[0] ?? "");
          if (key && !fieldErrors[key]) fieldErrors[key] = issue.message;
        }
      }
      const emailNorm = speaker.email.trim().toLowerCase();
      if (emailNorm && !fieldErrors.email) {
        if (seenEmails.has(emailNorm)) {
          fieldErrors.email = "duplicate-email";
        } else {
          seenEmails.add(emailNorm);
        }
      }
      if (Object.keys(fieldErrors).length > 0) {
        speakerFields[index] = fieldErrors;
      }
    });
    if (Object.keys(speakerFields).length > 0) {
      errors.speakerFields = speakerFields;
    }
  }

  return errors;
}

export function hasDraftErrors(errors: DraftValidationErrors): boolean {
  return (
    Boolean(errors.title) ||
    Boolean(errors.description) ||
    Boolean(errors.coverImageUrl) ||
    Boolean(errors.location) ||
    Boolean(errors.timezone) ||
    Boolean(errors.startsAt) ||
    Boolean(errors.endsAt) ||
    Boolean(errors.capacity) ||
    Boolean(errors.price) ||
    Boolean(errors.currency) ||
    Boolean(errors.speakers) ||
    (errors.speakerFields !== undefined &&
      Object.keys(errors.speakerFields).length > 0)
  );
}

/** Converts an ISO timestamp to the local `YYYY-MM-DDTHH:mm` value for `<input type="datetime-local">`. */
export function toDateTimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Converts a `<input type="datetime-local">` value to an ISO-8601 UTC string. */
export function fromDateTimeLocalValue(localValue: string): string | null {
  const trimmed = localValue.trim();
  if (!trimmed) return null;
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export type PublishReadinessIssueKey =
  | "title"
  | "location"
  | "startsAt"
  | "startsAtFuture"
  | "endsAt"
  | "endsAtAfterStart"
  | "capacity";

export interface PublishReadinessCheck {
  key: PublishReadinessIssueKey;
  passed: boolean;
}

export interface PublishReadinessResult {
  ready: boolean;
  checks: PublishReadinessCheck[];
  issues: PublishReadinessIssueKey[];
}

export function evaluatePublishReadiness(
  workshop: {
    title: string | null | undefined;
    location: string | null | undefined;
    startsAt: string | null | undefined;
    endsAt: string | null | undefined;
    capacity: number | null | undefined;
  },
  now: Date = new Date(),
): PublishReadinessResult {
  const titleTrimmed = (workshop.title ?? "").trim();
  const locationTrimmed = (workshop.location ?? "").trim();
  const startMs = workshop.startsAt
    ? Date.parse(workshop.startsAt)
    : Number.NaN;
  const endMs = workshop.endsAt ? Date.parse(workshop.endsAt) : Number.NaN;
  const hasValidStart = Number.isFinite(startMs);
  const hasValidEnd = Number.isFinite(endMs);

  const checks: PublishReadinessCheck[] = [
    {
      key: "title",
      passed: titleTrimmed.length >= 1 && titleTrimmed.length <= 255,
    },
    {
      key: "location",
      passed: locationTrimmed.length >= 1 && locationTrimmed.length <= 255,
    },
    {
      key: "startsAt",
      passed: hasValidStart,
    },
    {
      key: "startsAtFuture",
      passed: hasValidStart && startMs > now.getTime(),
    },
    {
      key: "endsAt",
      passed: hasValidEnd,
    },
    {
      key: "endsAtAfterStart",
      passed: hasValidStart && hasValidEnd && endMs > startMs,
    },
    {
      key: "capacity",
      passed:
        typeof workshop.capacity === "number" &&
        Number.isInteger(workshop.capacity) &&
        workshop.capacity >= 1 &&
        workshop.capacity <= 1_000_000,
    },
  ];

  const issues = checks.filter((c) => !c.passed).map((c) => c.key);
  return {
    ready: issues.length === 0,
    checks,
    issues,
  };
}

export interface UpdatePublishedWorkshopInput {
  id: string;
  version: number;
  title?: string;
  description?: string;
  coverImageUrl?: string;
  capacity?: number;
}

export interface PublishedWorkshopFormInput {
  title: string;
  description: string;
  coverImageUrl: string;
  capacity: string;
}

export type PublishedWorkshopFieldErrorKey =
  "title" | "description" | "coverImageUrl" | "capacity";

export interface PublishedWorkshopValidationResult {
  valid: boolean;
  errors: Partial<Record<PublishedWorkshopFieldErrorKey, string>>;
}

export function validatePublishedWorkshopForm(
  input: PublishedWorkshopFormInput,
): PublishedWorkshopValidationResult {
  const errors: Partial<Record<PublishedWorkshopFieldErrorKey, string>> = {};
  const title = input.title.trim();
  if (title.length === 0 || title.length > 255) {
    errors.title = "title";
  }

  if (input.description.trim().length > 5000) {
    errors.description = "description";
  }

  const cover = input.coverImageUrl.trim();
  if (cover.length > 0 && (cover.length > 2048 || !isSafeHttpUrl(cover))) {
    errors.coverImageUrl = "coverImageUrl";
  }

  const capTrimmed = input.capacity.trim();
  const capNum = Number(capTrimmed);
  if (
    capTrimmed.length === 0 ||
    !Number.isInteger(capNum) ||
    capNum < 1 ||
    capNum > 1_000_000
  ) {
    errors.capacity = "capacity";
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface RescheduleWorkshopInput {
  id: string;
  version: number;
  startsAt: string;
  endsAt: string;
}

export interface RescheduleFormInput {
  startsAtLocal: string;
  endsAtLocal: string;
  currentStartsAt: string | null;
  currentEndsAt: string | null;
}

export type RescheduleFieldErrorKey = "startsAt" | "endsAt" | "schedule";

export type RescheduleErrorReason =
  | "required"
  | "invalid-date"
  | "must-be-future"
  | "ends-before-starts"
  | "unchanged";

export interface RescheduleValidationResult {
  valid: boolean;
  errors: Partial<Record<RescheduleFieldErrorKey, RescheduleErrorReason>>;
  startsAtIso: string | null;
  endsAtIso: string | null;
}

function toEpochMinute(isoOrMs: string | number | null): number | null {
  if (isoOrMs === null) return null;
  const ms = typeof isoOrMs === "number" ? isoOrMs : Date.parse(isoOrMs);
  return Number.isFinite(ms) ? Math.floor(ms / 60_000) : null;
}

export function validateRescheduleForm(
  input: RescheduleFormInput,
  now: Date = new Date(),
): RescheduleValidationResult {
  const errors: Partial<
    Record<RescheduleFieldErrorKey, RescheduleErrorReason>
  > = {};

  const startsRaw = input.startsAtLocal.trim();
  const endsRaw = input.endsAtLocal.trim();
  const startsAtIso = startsRaw ? fromDateTimeLocalValue(startsRaw) : null;
  const endsAtIso = endsRaw ? fromDateTimeLocalValue(endsRaw) : null;

  if (!startsRaw) {
    errors.startsAt = "required";
  } else if (!startsAtIso) {
    errors.startsAt = "invalid-date";
  } else if (Date.parse(startsAtIso) <= now.getTime()) {
    errors.startsAt = "must-be-future";
  }

  if (!endsRaw) {
    errors.endsAt = "required";
  } else if (!endsAtIso) {
    errors.endsAt = "invalid-date";
  } else if (startsAtIso && Date.parse(endsAtIso) <= Date.parse(startsAtIso)) {
    errors.endsAt = "ends-before-starts";
  }

  if (!errors.startsAt && !errors.endsAt && startsAtIso && endsAtIso) {
    const curStartMin = toEpochMinute(input.currentStartsAt);
    const curEndMin = toEpochMinute(input.currentEndsAt);
    const nextStartMin = toEpochMinute(startsAtIso);
    const nextEndMin = toEpochMinute(endsAtIso);
    if (
      curStartMin !== null &&
      curEndMin !== null &&
      nextStartMin === curStartMin &&
      nextEndMin === curEndMin
    ) {
      errors.schedule = "unchanged";
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    startsAtIso,
    endsAtIso,
  };
}

export const MAX_CANCEL_REASON_LENGTH = 1000;

export interface CancelWorkshopInput {
  id: string;
  version: number;
  reason?: string;
}

export function canCancelWorkshop(
  workshop: { status: AdminWorkshopStatus; endsAt: string | null },
  now: Date = new Date(),
): boolean {
  if (workshop.status !== "PUBLISHED") return false;
  if (workshop.endsAt === null) return true;
  const endsMs = Date.parse(workshop.endsAt);
  if (!Number.isFinite(endsMs)) return true;
  return endsMs > now.getTime();
}

export function isWorkshopInProgress(
  workshop: {
    status: AdminWorkshopStatus;
    startsAt: string | null;
    endsAt: string | null;
  },
  now: Date = new Date(),
): boolean {
  if (workshop.status !== "PUBLISHED") return false;
  if (!workshop.startsAt || !workshop.endsAt) return false;
  const startsMs = Date.parse(workshop.startsAt);
  const endsMs = Date.parse(workshop.endsAt);
  if (!Number.isFinite(startsMs) || !Number.isFinite(endsMs)) return false;
  const nowMs = now.getTime();
  return startsMs <= nowMs && endsMs > nowMs;
}

export type CancelReasonValidationResult =
  | { valid: true; reason: string | undefined }
  | { valid: false; error: "max-length" };

export function validateCancelReason(
  raw: string,
): CancelReasonValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, reason: undefined };
  }
  if (trimmed.length > MAX_CANCEL_REASON_LENGTH) {
    return { valid: false, error: "max-length" };
  }
  return { valid: true, reason: trimmed };
}

export const MAX_STAFF_BATCH_SIZE = 50;
export const MAX_STAFF_SEARCH_LENGTH = 100;

export interface AssignedStaffItem {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  assignedAt: string;
}

export interface AvailableStaffItem {
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  phoneNumber: string | null;
  activeAssignmentsCount: number;
}

export interface ListAssignedStaffQuery {
  cursor?: string | null;
  size?: number;
}

export interface ListAvailableStaffQuery {
  q?: string;
  cursor?: string | null;
  size?: number;
}

export function canManageWorkshopStaff(
  workshop: { status: AdminWorkshopStatus; startsAt: string | null },
  now: Date = new Date(),
): boolean {
  if (workshop.status !== "PUBLISHED") return false;
  if (!workshop.startsAt) return false;
  const startsMs = Date.parse(workshop.startsAt);
  if (!Number.isFinite(startsMs)) return false;
  return startsMs > now.getTime();
}

export function isWorkshopStarted(
  workshop: { status: AdminWorkshopStatus; startsAt: string | null },
  now: Date = new Date(),
): boolean {
  if (workshop.status !== "PUBLISHED") return false;
  if (!workshop.startsAt) return false;
  const startsMs = Date.parse(workshop.startsAt);
  if (!Number.isFinite(startsMs)) return false;
  return startsMs <= now.getTime();
}

export type StaffSearchQueryValidationResult =
  | { valid: true; q: string | undefined }
  | { valid: false; error: "max-length" };

export function normalizeStaffSearchQuery(
  raw: string,
): StaffSearchQueryValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: true, q: undefined };
  }
  if (trimmed.length > MAX_STAFF_SEARCH_LENGTH) {
    return { valid: false, error: "max-length" };
  }
  return { valid: true, q: trimmed };
}

export function mergeStaffById<T extends { userId: string }>(
  existing: T[],
  incoming: T[],
): T[] {
  const seen = new Set(existing.map((item) => item.userId));
  const merged = [...existing];
  for (const item of incoming) {
    if (!seen.has(item.userId)) {
      seen.add(item.userId);
      merged.push(item);
    }
  }
  return merged;
}

import { describe, expect, it } from "vitest";
import {
  hasDraftErrors,
  isSafeHttpUrl,
  isValidUuid,
  mergeWorkshopsById,
  normalizeAdminSearchQuery,
  parseAdminSortParam,
  parseAdminStatusParam,
  parsePriceTypeParam,
  validateDraftForm,
  validateImageFile,
  validatePublishedWorkshopForm,
  validateRescheduleForm,
  canCancelWorkshop,
  isWorkshopInProgress,
  validateCancelReason,
  MAX_CANCEL_REASON_LENGTH,
  MAX_STAFF_SEARCH_LENGTH,
  canManageWorkshopStaff,
  isWorkshopStarted,
  normalizeStaffSearchQuery,
  mergeStaffById,
  evaluatePublishReadiness,
  toDateTimeLocalValue,
  type AdminWorkshopSummary,
  type DraftFormValues,
} from "./admin";

const baseForm = (
  overrides: Partial<DraftFormValues> = {},
): DraftFormValues => ({
  title: "Intro to AI",
  description: "",
  coverImageUrl: "",
  location: "Room A",
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: "2026-12-25T09:00",
  endsAt: "2026-12-25T11:00",
  capacity: "50",
  price: "0",
  currency: "USD",
  speakers: [],
  ...overrides,
});

const summary = (id: string, title = id): AdminWorkshopSummary => ({
  id,
  slug: id,
  title,
  description: null,
  coverImageUrl: null,
  location: null,
  timezone: "Asia/Ho_Chi_Minh",
  startsAt: null,
  endsAt: null,
  capacity: null,
  price: 0,
  currency: "USD",
  status: "DRAFT",
  version: 0,
  speakerCount: 0,
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
});

describe("admin workshop model helpers", () => {
  it("validates UUIDs and HTTP(S) URLs safely", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isSafeHttpUrl("https://example.com/a.png")).toBe(true);
    expect(isSafeHttpUrl("javascript:alert(1)")).toBe(false);
  });

  it("parses filter params and normalizes search queries", () => {
    expect(parseAdminStatusParam("draft")).toBe("DRAFT");
    expect(parseAdminStatusParam("invalid")).toBeUndefined();
    expect(parsePriceTypeParam("paid")).toBe("PAID");
    expect(parsePriceTypeParam("other")).toBeUndefined();
    expect(parseAdminSortParam("price,asc")).toBe("price,asc");
    expect(parseAdminSortParam("bad,sort")).toBe("createdAt,desc");
    expect(normalizeAdminSearchQuery("   ")).toBeUndefined();
    expect(normalizeAdminSearchQuery("a".repeat(120))?.length).toBe(100);
  });

  it("deduplicates merged workshops by id", () => {
    const merged = mergeWorkshopsById(
      [summary("1", "First"), summary("2", "Second")],
      [summary("2", "Duplicate"), summary("3", "Third")],
    );
    expect(merged.map((m) => m.id)).toEqual(["1", "2", "3"]);
    expect(merged[1].title).toBe("Second");
  });

  it("validates uploaded image files", () => {
    const valid = new File(["bytes"], "cover.png", { type: "image/png" });
    expect(validateImageFile(valid)).toBeNull();

    const empty = new File([], "empty.png", { type: "image/png" });
    expect(validateImageFile(empty)).toBe("empty");

    const badType = new File(["pdf"], "file.pdf", { type: "application/pdf" });
    expect(validateImageFile(badType)).toBe("invalid-type");

    const huge = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.jpg", {
      type: "image/jpeg",
    });
    expect(validateImageFile(huge)).toBe("too-large");
  });

  it("accepts a valid draft form", () => {
    expect(hasDraftErrors(validateDraftForm(baseForm()))).toBe(false);
  });

  it("flags blank title, endsAt <= startsAt, and speakers without schedule", () => {
    expect(validateDraftForm(baseForm({ title: "   " })).title).toBe(
      "required",
    );
    expect(
      validateDraftForm(
        baseForm({ startsAt: "2026-12-25T11:00", endsAt: "2026-12-25T09:00" }),
      ).endsAt,
    ).toBe("ends-before-starts");
    expect(
      validateDraftForm(
        baseForm({
          startsAt: "",
          endsAt: "",
          speakers: [
            {
              name: "Alice",
              email: "alice@example.edu",
              bio: "",
              avatarUrl: "",
              linkedinUrl: "",
            },
          ],
        }),
      ).speakers,
    ).toBe("schedule-required");
  });

  it("flags duplicate speaker emails case-insensitively", () => {
    const errors = validateDraftForm(
      baseForm({
        speakers: [
          {
            name: "Alice",
            email: "Alice@uni.edu",
            bio: "",
            avatarUrl: "",
            linkedinUrl: "",
          },
          {
            name: "Bob",
            email: "alice@uni.edu",
            bio: "",
            avatarUrl: "",
            linkedinUrl: "",
          },
        ],
      }),
    );
    expect(errors.speakerFields?.[1]?.email).toBe("duplicate-email");
  });
});

describe("evaluatePublishReadiness", () => {
  const now = new Date("2026-10-01T00:00:00Z");

  it("passes when all required publish fields are valid and in the future", () => {
    const result = evaluatePublishReadiness(
      {
        title: "Spring Modulith",
        location: "Hall A",
        startsAt: "2026-10-15T09:00:00Z",
        endsAt: "2026-10-15T12:00:00Z",
        capacity: 100,
      },
      now,
    );
    expect(result.ready).toBe(true);
    expect(result.issues).toEqual([]);
  });

  it("flags missing fields, past startsAt, and invalid endsAt", () => {
    const result = evaluatePublishReadiness(
      {
        title: " ",
        location: null,
        startsAt: "2026-09-30T09:00:00Z",
        endsAt: "2026-09-30T08:00:00Z",
        capacity: 0,
      },
      now,
    );
    expect(result.ready).toBe(false);
    expect(result.issues).toEqual([
      "title",
      "location",
      "startsAtFuture",
      "endsAtAfterStart",
      "capacity",
    ]);
  });
});

describe("validatePublishedWorkshopForm", () => {
  it("accepts valid title, description, coverImageUrl, and capacity", () => {
    const result = validatePublishedWorkshopForm({
      title: "Updated Workshop",
      description: "Details",
      coverImageUrl: "https://cdn.example.com/cover.jpg",
      capacity: "150",
    });
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
  });

  it("rejects blank title, unsafe cover URL, and invalid capacity", () => {
    const result = validatePublishedWorkshopForm({
      title: "   ",
      description: "",
      coverImageUrl: "javascript:alert(1)",
      capacity: "0",
    });
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({
      title: "title",
      coverImageUrl: "coverImageUrl",
      capacity: "capacity",
    });
  });
});

describe("validateRescheduleForm", () => {
  const now = new Date("2026-10-01T00:00:00Z");

  it("accepts a valid future schedule that differs from current window", () => {
    const result = validateRescheduleForm(
      {
        startsAtLocal: toDateTimeLocalValue("2026-12-01T10:00:00Z"),
        endsAtLocal: toDateTimeLocalValue("2026-12-01T12:00:00Z"),
        currentStartsAt: "2026-11-01T10:00:00Z",
        currentEndsAt: "2026-11-01T12:00:00Z",
      },
      now,
    );
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual({});
    expect(result.startsAtIso).toBe("2026-12-01T10:00:00.000Z");
    expect(result.endsAtIso).toBe("2026-12-01T12:00:00.000Z");
  });

  it("flags required fields, past start, and end <= start", () => {
    const missing = validateRescheduleForm(
      {
        startsAtLocal: "",
        endsAtLocal: "",
        currentStartsAt: null,
        currentEndsAt: null,
      },
      now,
    );
    expect(missing.valid).toBe(false);
    expect(missing.errors).toEqual({
      startsAt: "required",
      endsAt: "required",
    });

    const pastAndInverted = validateRescheduleForm(
      {
        startsAtLocal: toDateTimeLocalValue("2026-09-30T10:00:00Z"),
        endsAtLocal: toDateTimeLocalValue("2026-09-30T09:00:00Z"),
        currentStartsAt: "2026-11-01T10:00:00Z",
        currentEndsAt: "2026-11-01T12:00:00Z",
      },
      now,
    );
    expect(pastAndInverted.valid).toBe(false);
    expect(pastAndInverted.errors).toEqual({
      startsAt: "must-be-future",
      endsAt: "ends-before-starts",
    });
  });

  it("rejects unchanged schedule matching current epoch minute", () => {
    const result = validateRescheduleForm(
      {
        startsAtLocal: toDateTimeLocalValue("2026-11-01T10:00:00Z"),
        endsAtLocal: toDateTimeLocalValue("2026-11-01T12:00:00Z"),
        currentStartsAt: "2026-11-01T10:00:30Z",
        currentEndsAt: "2026-11-01T12:00:45Z",
      },
      now,
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toEqual({ schedule: "unchanged" });
  });
});

describe("canCancelWorkshop and isWorkshopInProgress", () => {
  const now = new Date("2026-10-01T10:00:00Z");

  it("allows canceling future and in-progress PUBLISHED workshops only", () => {
    expect(
      canCancelWorkshop(
        { status: "PUBLISHED", endsAt: "2026-10-01T12:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      canCancelWorkshop(
        { status: "PUBLISHED", endsAt: "2026-10-01T10:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canCancelWorkshop(
        { status: "PUBLISHED", endsAt: "2026-10-01T09:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(canCancelWorkshop({ status: "PUBLISHED", endsAt: null }, now)).toBe(
      true,
    );
    expect(
      canCancelWorkshop(
        { status: "DRAFT", endsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canCancelWorkshop(
        { status: "COMPLETED", endsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canCancelWorkshop(
        { status: "CANCELED", endsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
  });

  it("detects in-progress PUBLISHED workshops", () => {
    expect(
      isWorkshopInProgress(
        {
          status: "PUBLISHED",
          startsAt: "2026-10-01T09:00:00Z",
          endsAt: "2026-10-01T11:00:00Z",
        },
        now,
      ),
    ).toBe(true);
    expect(
      isWorkshopInProgress(
        {
          status: "PUBLISHED",
          startsAt: "2026-10-01T11:00:00Z",
          endsAt: "2026-10-01T12:00:00Z",
        },
        now,
      ),
    ).toBe(false);
    expect(
      isWorkshopInProgress(
        {
          status: "CANCELED",
          startsAt: "2026-10-01T09:00:00Z",
          endsAt: "2026-10-01T11:00:00Z",
        },
        now,
      ),
    ).toBe(false);
  });
});

describe("validateCancelReason", () => {
  it("treats blank or whitespace-only values as undefined", () => {
    expect(validateCancelReason("")).toEqual({
      valid: true,
      reason: undefined,
    });
    expect(validateCancelReason("   \n\t  ")).toEqual({
      valid: true,
      reason: undefined,
    });
  });

  it("trims valid reason and rejects > MAX_CANCEL_REASON_LENGTH", () => {
    expect(validateCancelReason("  Venue issue  ")).toEqual({
      valid: true,
      reason: "Venue issue",
    });
    expect(validateCancelReason("a".repeat(MAX_CANCEL_REASON_LENGTH))).toEqual({
      valid: true,
      reason: "a".repeat(MAX_CANCEL_REASON_LENGTH),
    });
    expect(
      validateCancelReason("a".repeat(MAX_CANCEL_REASON_LENGTH + 1)),
    ).toEqual({
      valid: false,
      error: "max-length",
    });
  });
});

describe("canManageWorkshopStaff and isWorkshopStarted", () => {
  const now = new Date("2026-10-01T10:00:00Z");

  it("allows managing staff only for upcoming PUBLISHED workshops", () => {
    expect(
      canManageWorkshopStaff(
        { status: "PUBLISHED", startsAt: "2026-10-01T12:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      canManageWorkshopStaff(
        { status: "PUBLISHED", startsAt: "2026-10-01T10:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canManageWorkshopStaff(
        { status: "PUBLISHED", startsAt: "2026-10-01T09:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canManageWorkshopStaff({ status: "PUBLISHED", startsAt: null }, now),
    ).toBe(false);
    expect(
      canManageWorkshopStaff(
        { status: "DRAFT", startsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canManageWorkshopStaff(
        { status: "COMPLETED", startsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      canManageWorkshopStaff(
        { status: "CANCELED", startsAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
  });

  it("detects started PUBLISHED workshops", () => {
    expect(
      isWorkshopStarted(
        { status: "PUBLISHED", startsAt: "2026-10-01T09:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isWorkshopStarted(
        { status: "PUBLISHED", startsAt: "2026-10-01T10:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isWorkshopStarted(
        { status: "PUBLISHED", startsAt: "2026-10-01T10:01:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      isWorkshopStarted(
        { status: "CANCELED", startsAt: "2026-10-01T09:00:00Z" },
        now,
      ),
    ).toBe(false);
  });
});

describe("normalizeStaffSearchQuery and mergeStaffById", () => {
  it("trims, converts blank to undefined, and enforces max length", () => {
    expect(normalizeStaffSearchQuery("   ")).toEqual({
      valid: true,
      q: undefined,
    });
    expect(normalizeStaffSearchQuery("  alice  ")).toEqual({
      valid: true,
      q: "alice",
    });
    expect(
      normalizeStaffSearchQuery("a".repeat(MAX_STAFF_SEARCH_LENGTH + 1)),
    ).toEqual({
      valid: false,
      error: "max-length",
    });
  });

  it("deduplicates staff items by userId preserving order", () => {
    const merged = mergeStaffById(
      [
        { userId: "u1", name: "Alice" },
        { userId: "u2", name: "Bob" },
      ],
      [
        { userId: "u2", name: "Bob duplicate" },
        { userId: "u3", name: "Carol" },
      ],
    );
    expect(merged).toEqual([
      { userId: "u1", name: "Alice" },
      { userId: "u2", name: "Bob" },
      { userId: "u3", name: "Carol" },
    ]);
  });
});

import {
  buildAssignedWorkshopsQuery,
  isUnfilteredSnapshotQuery,
} from "./workshopFilters";

describe("workshopFilters", () => {
  const now = new Date("2026-12-25T10:30:00Z");

  it("maps 'upcoming' filter to PUBLISHED status and start-of-day UTC", () => {
    const query = buildAssignedWorkshopsQuery(
      { preset: "upcoming", search: "  react  " },
      now,
    );
    expect(query.status).toBe("PUBLISHED");
    expect(query.from).toBeDefined();
    expect(query.to).toBeUndefined();
    expect(query.q).toBe("react");
    expect(query.size).toBe(20);
  });

  it("maps 'today' filter to PUBLISHED with from <= to", () => {
    const query = buildAssignedWorkshopsQuery(
      { preset: "today", search: "" },
      now,
    );
    expect(query.status).toBe("PUBLISHED");
    expect(query.from).toBeDefined();
    expect(query.to).toBeDefined();
    expect(query.q).toBeUndefined();
    expect(new Date(query.from!).getTime()).toBeLessThanOrEqual(
      new Date(query.to!).getTime(),
    );
  });

  it("maps 'published' and 'completed' filters cleanly", () => {
    expect(
      buildAssignedWorkshopsQuery({ preset: "published", search: "" }, now)
        .status,
    ).toBe("PUBLISHED");
    expect(
      buildAssignedWorkshopsQuery({ preset: "completed", search: "" }, now)
        .status,
    ).toBe("COMPLETED");
  });

  it("marks only 'all' with blank search as unfiltered snapshot query", () => {
    expect(isUnfilteredSnapshotQuery({ preset: "all", search: "   " })).toBe(
      true,
    );
    expect(isUnfilteredSnapshotQuery({ preset: "all", search: "ai" })).toBe(
      false,
    );
    expect(isUnfilteredSnapshotQuery({ preset: "upcoming", search: "" })).toBe(
      false,
    );
  });

  it("truncates search query to 200 characters", () => {
    const longSearch = "a".repeat(250);
    const query = buildAssignedWorkshopsQuery(
      { preset: "all", search: longSearch },
      now,
    );
    expect(query.q?.length).toBe(200);
  });
});

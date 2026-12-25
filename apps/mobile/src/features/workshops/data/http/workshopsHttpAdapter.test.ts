import type { HttpClient } from "@/shared/transport";
import { createWorkshopsHttpAdapter } from "./workshopsHttpAdapter";

describe("createWorkshopsHttpAdapter", () => {
  it("requests assigned workshops with query params and parses nullish fields", async () => {
    const request = jest.fn().mockResolvedValue({
      items: [
        {
          id: "w-1",
          title: "React Native 101",
          slug: "react-native-101",
          location: "Room A1",
          startsAt: "2026-11-15T02:00:00Z",
          endsAt: "2026-11-15T04:00:00Z",
          status: "PUBLISHED",
          organizationName: "CS Faculty",
          assignedAt: "2026-11-01T00:00:00Z",
        },
      ],
      cursor: { nextCursor: null, hasMore: false },
    });

    const adapter = createWorkshopsHttpAdapter({ request } as HttpClient);
    const page = await adapter.listAssigned({
      size: 20,
      status: "PUBLISHED",
      q: "react",
      from: "2026-11-15T00:00:00Z",
    });

    expect(request).toHaveBeenCalledWith(
      "/api/v1/workshops/assigned?size=20&status=PUBLISHED&from=2026-11-15T00%3A00%3A00Z&q=react",
      { method: "GET" },
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0].description).toBeUndefined();
    expect(page.cursor.hasMore).toBe(false);
  });

  it("requests assigned workshop detail including speakers and capacity", async () => {
    const request = jest.fn().mockResolvedValue({
      id: "w-1",
      title: "React Native 101",
      slug: "react-native-101",
      location: "Room A1",
      startsAt: "2026-11-15T02:00:00Z",
      endsAt: "2026-11-15T04:00:00Z",
      timezone: "Asia/Ho_Chi_Minh",
      status: "PUBLISHED",
      capacity: 100,
      organizationName: "CS Faculty",
      assignedAt: "2026-11-01T00:00:00Z",
      speakers: [
        {
          id: "s-1",
          name: "Jane Doe",
          email: "jane@uni.edu",
          sortOrder: 0,
        },
      ],
    });

    const adapter = createWorkshopsHttpAdapter({ request } as HttpClient);
    const detail = await adapter.getAssignedDetail("w-1");

    expect(request).toHaveBeenCalledWith("/api/v1/workshops/assigned/w-1", {
      method: "GET",
    });
    expect(detail.capacity).toBe(100);
    expect(detail.speakers).toHaveLength(1);
  });
});

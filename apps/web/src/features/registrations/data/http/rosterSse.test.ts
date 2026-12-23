import { describe, expect, it, vi } from "vitest";
import {
  parseRegistrationUpdatedFrame,
  startRosterSseStream,
} from "./rosterSse";

const WORKSHOP_ID = "3fa85f64-5717-4562-b3fc-2c963f66afa6";

describe("parseRegistrationUpdatedFrame", () => {
  it("parses a matching registration.updated frame", () => {
    const raw = [
      "event: registration.updated",
      `data: ${JSON.stringify({
        eventId: "e1",
        eventType: "registration.updated",
        timestamp: "2026-12-24T05:00:00Z",
        payload: {
          workshopId: WORKSHOP_ID,
          confirmedCount: 12,
          pendingCount: 3,
          capacity: 50,
          availableSeats: 35,
          lastUpdatedAt: "2026-12-24T05:00:00Z",
        },
      })}`,
    ].join("\n");

    expect(parseRegistrationUpdatedFrame(raw, WORKSHOP_ID)).toEqual({
      workshopId: WORKSHOP_ID,
      confirmedCount: 12,
      pendingCount: 3,
      capacity: 50,
      availableSeats: 35,
      lastUpdatedAt: "2026-12-24T05:00:00Z",
    });
  });

  it("ignores heartbeats, wrong workshopId, and malformed JSON", () => {
    expect(
      parseRegistrationUpdatedFrame(": heartbeat", WORKSHOP_ID),
    ).toBeNull();
    expect(
      parseRegistrationUpdatedFrame(
        "event: ping\ndata: {bad json",
        WORKSHOP_ID,
      ),
    ).toBeNull();
    const otherWorkshop = `data: ${JSON.stringify({
      eventType: "registration.updated",
      payload: {
        workshopId: "00000000-0000-0000-0000-000000000000",
        confirmedCount: 1,
        pendingCount: 0,
        capacity: 10,
        availableSeats: 9,
        lastUpdatedAt: "2026-12-24T05:00:00Z",
      },
    })}`;
    expect(
      parseRegistrationUpdatedFrame(otherWorkshop, WORKSHOP_ID),
    ).toBeNull();
  });
});

describe("startRosterSseStream", () => {
  it("falls back to manual state when access token is missing", () => {
    const onStateChange = vi.fn();
    const onEvent = vi.fn();
    const controller = new AbortController();

    startRosterSseStream(
      { apiBaseUrl: "http://localhost:8080", getAccessToken: () => null },
      WORKSHOP_ID,
      { onEvent, onStateChange },
      controller.signal,
    );

    expect(onStateChange).toHaveBeenCalledWith("manual");
    expect(onEvent).not.toHaveBeenCalled();
  });

  it("streams chunks with Authorization header and emits parsed events", async () => {
    const encoder = new TextEncoder();
    const payload = JSON.stringify({
      eventType: "registration.updated",
      payload: {
        workshopId: WORKSHOP_ID,
        confirmedCount: 7,
        pendingCount: 2,
        capacity: 20,
        availableSeats: 11,
        lastUpdatedAt: "2026-12-24T05:10:00Z",
      },
    });
    const full = `event: registration.updated\ndata: ${payload}\n\n`;
    const part1 = full.slice(0, 30);
    const part2 = full.slice(30);

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(part1));
        controller.enqueue(encoder.encode(part2));
        controller.close();
      },
    });

    const fetchFn = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      }),
    );

    const states: string[] = [];
    const onEvent = vi.fn();
    const abort = new AbortController();

    startRosterSseStream(
      {
        apiBaseUrl: "http://localhost:8080/",
        getAccessToken: () => "jwt-token",
        fetchFn,
      },
      WORKSHOP_ID,
      {
        onEvent,
        onStateChange: (s) => states.push(s),
      },
      abort.signal,
    );

    await vi.waitFor(() => expect(onEvent).toHaveBeenCalledTimes(1));
    expect(fetchFn).toHaveBeenCalledWith(
      "http://localhost:8080/api/v1/stream/events",
      expect.objectContaining({
        headers: {
          Accept: "text/event-stream",
          Authorization: "Bearer jwt-token",
        },
      }),
    );
    expect(states).toContain("connecting");
    expect(states).toContain("live");
    expect(onEvent).toHaveBeenCalledWith(
      expect.objectContaining({ confirmedCount: 7, pendingCount: 2 }),
    );
  });
});

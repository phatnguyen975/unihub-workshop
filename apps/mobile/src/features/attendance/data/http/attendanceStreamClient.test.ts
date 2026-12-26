import {
  createAttendanceStreamClient,
  type EventSourceLike,
  type EventSourceOptionsLike,
} from "./attendanceStreamClient";

class FakeEventSource implements EventSourceLike {
  readonly url: string;
  readonly options: EventSourceOptionsLike;
  private readonly listeners = new Map<
    string,
    Set<(event: { data?: string | null; xhrStatus?: number }) => void>
  >();
  closed = false;

  constructor(url: string, options: EventSourceOptionsLike) {
    this.url = url;
    this.options = options;
  }

  addEventListener(
    eventName: string,
    listener: (event: { data?: string | null; xhrStatus?: number }) => void,
  ): void {
    const set = this.listeners.get(eventName) ?? new Set();
    set.add(listener);
    this.listeners.set(eventName, set);
  }

  removeAllEventListeners(): void {
    this.listeners.clear();
  }

  close(): void {
    this.closed = true;
  }

  emit(
    eventName: string,
    event: { data?: string | null; xhrStatus?: number },
  ): void {
    for (const listener of this.listeners.get(eventName) ?? []) {
      listener(event);
    }
  }
}

describe("createAttendanceStreamClient", () => {
  const workshopId = "9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d";

  it("connects with Authorization Bearer header (never query param) and parses attendance.updated", async () => {
    let instance: FakeEventSource | null = null;
    const client = createAttendanceStreamClient({
      baseUrl: "https://api.example.com/",
      getAccessToken: async () => "jwt-token-123",
      createEventSource: (url, options) => {
        instance = new FakeEventSource(url, options);
        return instance;
      },
    });

    const onAttendanceUpdated = jest.fn();
    const onConnectionStateChange = jest.fn();
    const unsubscribe = client.subscribe({
      onAttendanceUpdated,
      onConnectionStateChange,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(instance).not.toBeNull();
    const created = instance as unknown as FakeEventSource;
    expect(created.url).toBe("https://api.example.com/api/v1/stream/events");
    expect(created.url).not.toContain("token");
    expect(created.options.headers).toMatchObject({
      Authorization: "Bearer jwt-token-123",
      Accept: "text/event-stream",
    });

    created.emit("open", {});
    expect(onConnectionStateChange).toHaveBeenLastCalledWith("connected");

    created.emit("attendance.updated", {
      data: JSON.stringify({
        eventId: "550e8400-e29b-41d4-a716-446655440005",
        eventType: "attendance.updated",
        timestamp: "2026-12-26T09:09:01Z",
        payload: {
          workshopId,
          checkedInCount: 12,
          capacity: 100,
          lastSyncedAt: "2026-12-26T09:09:01Z",
        },
      }),
    });

    expect(onAttendanceUpdated).toHaveBeenCalledWith({
      workshopId,
      checkedInCount: 12,
      capacity: 100,
      lastSyncedAt: "2026-12-26T09:09:01Z",
    });

    // Malformed event is ignored safely
    created.emit("attendance.updated", { data: "{not-json" });
    expect(onAttendanceUpdated).toHaveBeenCalledTimes(1);

    unsubscribe();
    expect(created.closed).toBe(true);
  });

  it("reports unauthorized and stops when SSE returns 401", async () => {
    let instance: FakeEventSource | null = null;
    const client = createAttendanceStreamClient({
      baseUrl: "https://api.example.com",
      getAccessToken: async () => "expired-token",
      createEventSource: (url, options) => {
        instance = new FakeEventSource(url, options);
        return instance;
      },
    });

    const onUnauthorized = jest.fn();
    const onConnectionStateChange = jest.fn();
    client.subscribe({
      onAttendanceUpdated: jest.fn(),
      onConnectionStateChange,
      onUnauthorized,
    });

    await Promise.resolve();
    await Promise.resolve();

    const created = instance as unknown as FakeEventSource;
    created.emit("error", { xhrStatus: 401 });

    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onConnectionStateChange).toHaveBeenLastCalledWith("error");
    expect(created.closed).toBe(true);
  });

  it("reports error state when access token is missing", async () => {
    const createEventSource = jest.fn();
    const client = createAttendanceStreamClient({
      baseUrl: "https://api.example.com",
      getAccessToken: async () => null,
      createEventSource,
    });

    const onUnauthorized = jest.fn();
    const onConnectionStateChange = jest.fn();
    client.subscribe({
      onAttendanceUpdated: jest.fn(),
      onConnectionStateChange,
      onUnauthorized,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(createEventSource).not.toHaveBeenCalled();
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onConnectionStateChange).toHaveBeenLastCalledWith("error");
  });
});

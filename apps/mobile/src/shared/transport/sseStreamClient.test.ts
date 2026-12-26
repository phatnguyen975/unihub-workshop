import {
  createSseStreamClient,
  type EventSourceLike,
  type EventSourceOptionsLike,
} from "./sseStreamClient";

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

describe("createSseStreamClient", () => {
  it("shares one EventSource across multiple subscribers and tears down on last unsubscribe", async () => {
    let createdCount = 0;
    let instance: FakeEventSource | null = null;
    const client = createSseStreamClient({
      baseUrl: "https://api.example.com/",
      getAccessToken: async () => "jwt-token-abc",
      createEventSource: (url, options) => {
        createdCount += 1;
        instance = new FakeEventSource(url, options);
        return instance;
      },
    });

    const onAttendance = jest.fn();
    const onNotification = jest.fn();
    const onStateA = jest.fn();
    const onStateB = jest.fn();

    const unsubA = client.subscribe({
      events: { "attendance.updated": onAttendance },
      onConnectionStateChange: onStateA,
    });
    const unsubB = client.subscribe({
      events: { "notification.new": onNotification },
      onConnectionStateChange: onStateB,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(createdCount).toBe(1);
    const created = instance as unknown as FakeEventSource;
    expect(created.url).toBe("https://api.example.com/api/v1/stream/events");
    expect(created.url).not.toContain("token");
    expect(created.options.headers).toMatchObject({
      Authorization: "Bearer jwt-token-abc",
      Accept: "text/event-stream",
    });

    created.emit("open", {});
    expect(onStateA).toHaveBeenLastCalledWith("connected");
    expect(onStateB).toHaveBeenLastCalledWith("connected");

    created.emit("attendance.updated", { data: '{"ok":true}' });
    created.emit("notification.new", { data: '{"id":"1"}' });
    expect(onAttendance).toHaveBeenCalledWith('{"ok":true}');
    expect(onNotification).toHaveBeenCalledWith('{"id":"1"}');

    // First unsubscribe keeps socket open for remaining subscriber
    unsubA();
    expect(created.closed).toBe(false);

    // Second unsubscribe closes socket
    unsubB();
    expect(created.closed).toBe(true);
  });

  it("notifies all subscribers and closes socket on 401", async () => {
    let instance: FakeEventSource | null = null;
    const client = createSseStreamClient({
      baseUrl: "https://api.example.com",
      getAccessToken: async () => "expired-token",
      createEventSource: (url, options) => {
        instance = new FakeEventSource(url, options);
        return instance;
      },
    });

    const onUnauthorizedA = jest.fn();
    const onUnauthorizedB = jest.fn();
    const onStateA = jest.fn();

    client.subscribe({
      events: { "attendance.updated": jest.fn() },
      onConnectionStateChange: onStateA,
      onUnauthorized: onUnauthorizedA,
    });
    client.subscribe({
      events: { "notification.read": jest.fn() },
      onUnauthorized: onUnauthorizedB,
    });

    await Promise.resolve();
    await Promise.resolve();

    const created = instance as unknown as FakeEventSource;
    created.emit("error", { xhrStatus: 401 });

    expect(onUnauthorizedA).toHaveBeenCalledTimes(1);
    expect(onUnauthorizedB).toHaveBeenCalledTimes(1);
    expect(onStateA).toHaveBeenLastCalledWith("error");
    expect(created.closed).toBe(true);
  });

  it("reports reconnecting after socket has opened once", async () => {
    let instance: FakeEventSource | null = null;
    const client = createSseStreamClient({
      baseUrl: "https://api.example.com",
      getAccessToken: async () => "token",
      createEventSource: (url, options) => {
        instance = new FakeEventSource(url, options);
        return instance;
      },
    });

    const onState = jest.fn();
    client.subscribe({
      events: { "notification.new": jest.fn() },
      onConnectionStateChange: onState,
    });

    await Promise.resolve();
    await Promise.resolve();

    const created = instance as unknown as FakeEventSource;
    created.emit("open", {});
    created.emit("error", { xhrStatus: 0 });

    expect(onState).toHaveBeenLastCalledWith("reconnecting");
  });

  it("reports error and unauthorized when access token is missing", async () => {
    const createEventSource = jest.fn();
    const client = createSseStreamClient({
      baseUrl: "https://api.example.com",
      getAccessToken: async () => null,
      createEventSource,
    });

    const onState = jest.fn();
    const onUnauthorized = jest.fn();
    client.subscribe({
      events: { "notification.new": jest.fn() },
      onConnectionStateChange: onState,
      onUnauthorized,
    });

    await Promise.resolve();
    await Promise.resolve();

    expect(createEventSource).not.toHaveBeenCalled();
    expect(onState).toHaveBeenLastCalledWith("error");
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
});

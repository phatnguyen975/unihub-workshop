import EventSource from "react-native-sse";

export type SseConnectionState =
  "connecting" | "connected" | "reconnecting" | "error";

export interface EventSourceOptionsLike {
  readonly headers: Record<string, string>;
  readonly pollingInterval?: number;
}

export interface EventSourceEventLike {
  readonly data?: string | null;
  readonly xhrStatus?: number;
}

export interface EventSourceLike {
  addEventListener(
    eventName: string,
    listener: (event: EventSourceEventLike) => void,
  ): void;
  removeAllEventListeners(): void;
  close(): void;
}

export interface SseSubscription {
  readonly events: Readonly<Record<string, (data: string) => void>>;
  readonly onConnectionStateChange?: (state: SseConnectionState) => void;
  readonly onUnauthorized?: () => void;
}

export interface SseStreamClientConfig {
  readonly baseUrl: string;
  readonly getAccessToken: () => Promise<string | null>;
  readonly createEventSource?: (
    url: string,
    options: EventSourceOptionsLike,
  ) => EventSourceLike;
  readonly pollingIntervalMs?: number;
}

export interface SseStreamClient {
  subscribe(subscription: SseSubscription): () => void;
}

export function createSseStreamClient(
  config: SseStreamClientConfig,
): SseStreamClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const streamUrl = `${baseUrl}/api/v1/stream/events`;
  const pollingInterval = config.pollingIntervalMs ?? 3000;
  const createSource =
    config.createEventSource ??
    ((url: string, options: EventSourceOptionsLike): EventSourceLike =>
      new EventSource(url, options));

  const subscribers = new Set<SseSubscription>();
  const attachedEventNames = new Set<string>();
  let source: EventSourceLike | null = null;
  let connectingPromise: Promise<void> | null = null;
  let hasOpenedOnce = false;
  let currentState: SseConnectionState = "connecting";
  let connectionEpoch = 0;

  function broadcastState(next: SseConnectionState): void {
    currentState = next;
    for (const sub of subscribers) {
      sub.onConnectionStateChange?.(next);
    }
  }

  function broadcastUnauthorized(): void {
    for (const sub of subscribers) {
      sub.onUnauthorized?.();
    }
  }

  function attachEventName(target: EventSourceLike, eventName: string): void {
    if (attachedEventNames.has(eventName)) {
      return;
    }
    attachedEventNames.add(eventName);
    target.addEventListener(eventName, (event) => {
      if (!event.data) {
        return;
      }
      for (const sub of subscribers) {
        sub.events[eventName]?.(event.data);
      }
    });
  }

  function teardownSocket(): void {
    connectionEpoch += 1;
    connectingPromise = null;
    hasOpenedOnce = false;
    attachedEventNames.clear();
    if (source) {
      source.removeAllEventListeners();
      source.close();
      source = null;
    }
  }

  function ensureConnected(): void {
    if (source || connectingPromise || subscribers.size === 0) {
      return;
    }

    const epoch = connectionEpoch;
    broadcastState("connecting");

    connectingPromise = config
      .getAccessToken()
      .then((token) => {
        if (epoch !== connectionEpoch || subscribers.size === 0) {
          return;
        }
        if (!token) {
          connectingPromise = null;
          broadcastState("error");
          broadcastUnauthorized();
          return;
        }

        const nextSource = createSource(streamUrl, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "text/event-stream",
          },
          pollingInterval,
        });
        source = nextSource;
        connectingPromise = null;

        nextSource.addEventListener("open", () => {
          if (epoch !== connectionEpoch) {
            return;
          }
          hasOpenedOnce = true;
          broadcastState("connected");
        });

        nextSource.addEventListener("error", (event) => {
          if (epoch !== connectionEpoch) {
            return;
          }
          if (event.xhrStatus === 401 || event.xhrStatus === 403) {
            const isUnauthorized = event.xhrStatus === 401;
            teardownSocket();
            broadcastState("error");
            if (isUnauthorized) {
              broadcastUnauthorized();
            }
            return;
          }
          broadcastState(hasOpenedOnce ? "reconnecting" : "error");
        });

        for (const sub of subscribers) {
          for (const eventName of Object.keys(sub.events)) {
            attachEventName(nextSource, eventName);
          }
        }
      })
      .catch(() => {
        if (epoch === connectionEpoch) {
          connectingPromise = null;
          broadcastState("error");
        }
      });
  }

  return {
    subscribe(subscription: SseSubscription): () => void {
      subscribers.add(subscription);

      if (source) {
        for (const eventName of Object.keys(subscription.events)) {
          attachEventName(source, eventName);
        }
        subscription.onConnectionStateChange?.(currentState);
      } else {
        ensureConnected();
      }

      return () => {
        subscribers.delete(subscription);
        if (subscribers.size === 0) {
          teardownSocket();
        }
      };
    },
  };
}

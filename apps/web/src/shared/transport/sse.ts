const DEFAULT_STREAM_PATH = "/api/v1/stream/events";
const IDLE_CLOSE_DELAY_MS = 5000;

export type SseStreamState = "connecting" | "live" | "reconnecting" | "manual";

export interface SseStreamOptions {
  apiBaseUrl: string;
  getAccessToken: () => string | null;
  refreshAccessToken?: () => Promise<boolean>;
  fetchFn?: typeof fetch;
  path?: string;
}

export interface SseStreamHandlers {
  onFrame: (rawFrame: string) => void;
  onStateChange: (state: SseStreamState) => void;
}

interface HubEntry {
  key: string;
  token: string;
  state: SseStreamState;
  subscribers: Set<SseStreamHandlers>;
  controller: AbortController | null;
  idleTimer: ReturnType<typeof setTimeout> | null;
}

const hubs = new Map<string, HubEntry>();

function notifyState(entry: HubEntry, next: SseStreamState): void {
  entry.state = next;
  for (const sub of entry.subscribers) {
    sub.onStateChange(next);
  }
}

function closeHub(entry: HubEntry): void {
  if (entry.idleTimer !== null) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }
  entry.controller?.abort();
  entry.controller = null;
  if (hubs.get(entry.key) === entry) {
    hubs.delete(entry.key);
  }
}

function openHubConnection(
  entry: HubEntry,
  options: SseStreamOptions,
  url: string,
): void {
  const controller = new AbortController();
  entry.controller = controller;

  const fetchImpl = options.fetchFn ?? fetch;
  notifyState(entry, "connecting");

  const openStream = (bearer: string) =>
    fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        Authorization: `Bearer ${bearer}`,
      },
      signal: controller.signal,
    });

  void (async () => {
    try {
      let response = await openStream(entry.token);
      if (controller.signal.aborted) return;

      if (response.status === 401 && options.refreshAccessToken) {
        const refreshed = await options.refreshAccessToken();
        if (controller.signal.aborted) return;
        const freshToken = refreshed ? options.getAccessToken() : null;
        if (freshToken) {
          entry.token = freshToken;
          response = await openStream(freshToken);
          if (controller.signal.aborted) return;
        }
      }

      if (!response.ok || !response.body) {
        if (hubs.get(entry.key) === entry) {
          entry.controller = null;
          notifyState(entry, "manual");
        }
        return;
      }

      notifyState(entry, "live");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done || controller.signal.aborted) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          for (const sub of entry.subscribers) {
            sub.onFrame(frame);
          }
        }
      }

      if (!controller.signal.aborted && hubs.get(entry.key) === entry) {
        entry.controller = null;
        notifyState(entry, "manual");
      }
    } catch {
      if (!controller.signal.aborted && hubs.get(entry.key) === entry) {
        entry.controller = null;
        notifyState(entry, "manual");
      }
    }
  })();
}

/**
 * Subscribes to a shared, reference-counted authenticated `fetch()` SSE stream
 * sending `Authorization: Bearer <JWT>` in headers (never query params).
 * Keeps the connection alive for a short grace period on unsubscribe so route
 * transitions (e.g. Registrations <-> Attendance) stay instantaneously `live`
 * without reopening the stream or consuming extra rate-limit tokens.
 */
export function startAuthenticatedSseStream(
  options: SseStreamOptions,
  handlers: SseStreamHandlers,
  signal: AbortSignal,
): void {
  const token = options.getAccessToken();
  if (!token) {
    handlers.onStateChange("manual");
    return;
  }

  if (signal.aborted) return;

  const baseUrl = options.apiBaseUrl.replace(/\/+$/, "");
  const path = options.path ?? DEFAULT_STREAM_PATH;
  const url = `${baseUrl}${path}`;

  let entry = hubs.get(url);

  // If the authenticated token changed, tear down the old user's stream.
  if (entry && entry.token !== token) {
    closeHub(entry);
    entry = undefined;
  }

  if (!entry) {
    entry = {
      key: url,
      token,
      state: "connecting",
      subscribers: new Set(),
      controller: null,
      idleTimer: null,
    };
    hubs.set(url, entry);
  }

  if (entry.idleTimer !== null) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }

  entry.subscribers.add(handlers);

  if (entry.controller) {
    // Reuse existing live/connecting stream immediately.
    handlers.onStateChange(entry.state);
  } else {
    openHubConnection(entry, options, url);
  }

  const activeEntry = entry;
  const onAbort = () => {
    activeEntry.subscribers.delete(handlers);
    if (activeEntry.subscribers.size === 0 && activeEntry.idleTimer === null) {
      activeEntry.idleTimer = setTimeout(() => {
        if (activeEntry.subscribers.size === 0) {
          closeHub(activeEntry);
        }
      }, IDLE_CLOSE_DELAY_MS);
    }
  };

  signal.addEventListener("abort", onAbort, { once: true });
}

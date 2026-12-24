const DEFAULT_STREAM_PATH = "/api/v1/stream/events";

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

/**
 * Opens an authenticated `fetch()` SSE stream sending `Authorization: Bearer <JWT>`
 * in headers (never query params). Retries once after a 401 token refresh when
 * `refreshAccessToken` is supplied, and degrades cleanly to `manual` on failure.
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

  const fetchImpl = options.fetchFn ?? fetch;
  const baseUrl = options.apiBaseUrl.replace(/\/+$/, "");
  const path = options.path ?? DEFAULT_STREAM_PATH;
  const url = `${baseUrl}${path}`;

  handlers.onStateChange("connecting");

  const openStream = (bearer: string) =>
    fetchImpl(url, {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        Authorization: `Bearer ${bearer}`,
      },
      signal,
    });

  void (async () => {
    try {
      let response = await openStream(token);
      if (signal.aborted) return;

      if (response.status === 401 && options.refreshAccessToken) {
        const refreshed = await options.refreshAccessToken();
        if (signal.aborted) return;
        const freshToken = refreshed ? options.getAccessToken() : null;
        if (freshToken) {
          response = await openStream(freshToken);
          if (signal.aborted) return;
        }
      }

      if (!response.ok || !response.body) {
        handlers.onStateChange("manual");
        return;
      }

      handlers.onStateChange("live");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (done || signal.aborted) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split(/\r?\n\r?\n/);
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          handlers.onFrame(frame);
        }
      }

      if (!signal.aborted) {
        handlers.onStateChange("manual");
      }
    } catch {
      if (!signal.aborted) {
        handlers.onStateChange("manual");
      }
    }
  })();
}

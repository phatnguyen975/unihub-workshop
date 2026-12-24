import { ApiError, type ApiEnvelope } from "./apiError";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface HttpRequestOptions {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly skipAuth?: boolean;
}

export interface HttpClientConfig {
  readonly baseUrl: string;
  readonly fetchImpl?: typeof fetch;
  readonly getAccessToken?: () => Promise<string | null>;
  readonly getLocale?: () => string;
  readonly createCorrelationId?: () => string;
  readonly defaultTimeoutMs?: number;
}

export interface HttpClient {
  request<T>(path: string, options?: HttpRequestOptions): Promise<T>;
}

const DEFAULT_TIMEOUT_MS = 15_000;

function normalizePath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;
  const defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;

  return {
    async request<T>(
      path: string,
      options: HttpRequestOptions = {},
    ): Promise<T> {
      const headers: Record<string, string> = {
        Accept: "application/json",
        ...options.headers,
      };

      if (options.body !== undefined && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
      }

      if (config.getLocale) {
        headers["Accept-Language"] = config.getLocale();
      }

      if (config.createCorrelationId && !headers["X-Correlation-ID"]) {
        headers["X-Correlation-ID"] = config.createCorrelationId();
      }

      if (!options.skipAuth && config.getAccessToken) {
        const token = await config.getAccessToken();
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(
        () => controller.abort(),
        options.timeoutMs ?? defaultTimeoutMs,
      );

      if (options.signal) {
        options.signal.addEventListener("abort", () => controller.abort(), {
          once: true,
        });
      }

      let response: Response;
      try {
        response = await fetchImpl(`${baseUrl}${normalizePath(path)}`, {
          method: options.method ?? "GET",
          headers,
          body:
            options.body !== undefined
              ? JSON.stringify(options.body)
              : undefined,
          signal: controller.signal,
        });
      } catch {
        throw new ApiError({
          status: 0,
          type: "urn:unihub:error:network",
          title: "Network Error",
          detail: "Unable to reach the server.",
          isNetworkError: true,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      const text = await response.text();
      let payload: ApiEnvelope<T> | null = null;
      if (text.length > 0) {
        try {
          payload = JSON.parse(text) as ApiEnvelope<T>;
        } catch {
          payload = null;
        }
      }

      if (!response.ok || payload?.success === false) {
        throw new ApiError({
          status: payload?.error?.status ?? response.status,
          type: payload?.error?.type ?? "urn:unihub:error:http",
          title:
            payload?.error?.title ?? response.statusText ?? "Request Failed",
          detail:
            payload?.error?.detail ??
            payload?.message ??
            `Request failed with status ${response.status}.`,
          traceId: payload?.metadata?.traceId,
          validationErrors: payload?.error?.validationErrors,
        });
      }

      if (payload && "data" in payload) {
        return payload.data as T;
      }

      return payload as T;
    },
  };
}

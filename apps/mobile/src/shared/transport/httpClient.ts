import { ApiError, type ApiEnvelope } from "./apiError";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface HttpRequestOptions {
  readonly method?: HttpMethod;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
  readonly signal?: AbortSignal;
  readonly timeoutMs?: number;
  readonly skipAuth?: boolean;
  readonly skipAuthRefresh?: boolean;
}

export interface HttpClientConfig {
  readonly baseUrl: string;
  readonly fetchImpl?: typeof fetch;
  readonly getAccessToken?: () => Promise<string | null>;
  readonly onUnauthorized?: () => Promise<string | null>;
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

function parseRetryAfterSeconds(headers: Headers): number | undefined {
  const raw = headers.get("Retry-After");
  if (!raw) {
    return undefined;
  }
  const parsed = Number.parseInt(raw.trim(), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function createHttpClient(config: HttpClientConfig): HttpClient {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const fetchImpl = config.fetchImpl ?? fetch;
  const defaultTimeoutMs = config.defaultTimeoutMs ?? DEFAULT_TIMEOUT_MS;
  let activeRefreshPromise: Promise<string | null> | null = null;

  async function refreshAccessToken(): Promise<string | null> {
    if (!config.onUnauthorized) {
      return null;
    }
    if (!activeRefreshPromise) {
      activeRefreshPromise = config.onUnauthorized().finally(() => {
        activeRefreshPromise = null;
      });
    }
    return activeRefreshPromise;
  }

  async function executeRequest<T>(
    path: string,
    options: HttpRequestOptions,
    hasRetried: boolean,
    overrideToken?: string,
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...options.headers,
    };

    const isFormData =
      typeof FormData !== "undefined" && options.body instanceof FormData;

    if (options.body !== undefined && !isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    if (config.getLocale) {
      headers["Accept-Language"] = config.getLocale();
    }

    if (config.createCorrelationId && !headers["X-Correlation-ID"]) {
      headers["X-Correlation-ID"] = config.createCorrelationId();
    }

    if (!options.skipAuth) {
      const token =
        overrideToken ??
        (config.getAccessToken ? await config.getAccessToken() : null);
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
          options.body === undefined
            ? undefined
            : isFormData
              ? (options.body as FormData)
              : JSON.stringify(options.body),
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

    if (
      response.status === 401 &&
      !hasRetried &&
      !options.skipAuth &&
      !options.skipAuthRefresh &&
      config.onUnauthorized
    ) {
      const refreshedToken = await refreshAccessToken();
      if (refreshedToken) {
        return executeRequest<T>(path, options, true, refreshedToken);
      }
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
        title: payload?.error?.title ?? response.statusText ?? "Request Failed",
        detail:
          payload?.error?.detail ??
          payload?.message ??
          `Request failed with status ${response.status}.`,
        traceId: payload?.metadata?.traceId,
        validationErrors: payload?.error?.validationErrors,
        retryAfterSeconds: parseRetryAfterSeconds(response.headers),
      });
    }

    if (payload && "data" in payload) {
      return payload.data as T;
    }

    return payload as T;
  }

  return {
    request<T>(path: string, options: HttpRequestOptions = {}): Promise<T> {
      return executeRequest<T>(path, options, false);
    },
  };
}

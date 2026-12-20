import { isRecord } from "../lib/typeGuards";

export interface SuccessEnvelope {
  message?: string;
  data?: Record<string, unknown>;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  validationErrors?: string[];
}

export interface TransportResponse {
  status: number;
  retryAfterSeconds: number | null;
  bodyReadable: boolean;
  body: unknown;
  envelope: SuccessEnvelope | null;
  problem: ProblemDetails | null;
}

export type TransportResult =
  | { kind: "response"; response: TransportResponse }
  | { kind: "timeout" }
  | { kind: "network" };

export type HttpMethod = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export interface RequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface AuthorizedRequestOptions extends RequestOptions {
  auth?: boolean;
  retryOn401?: boolean;
}

export interface SessionReader {
  user(): { id: string } | null;
  accessToken(): string | null;
  refreshToken(): string | null;
  locked?(): boolean;
}

export interface AuthorizedHttpClient {
  request(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: AuthorizedRequestOptions,
  ): Promise<TransportResult>;
  readonly store: SessionReader;
}

export interface HttpTransport {
  request(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<TransportResult>;
  post(
    path: string,
    body: unknown,
    options?: RequestOptions,
  ): Promise<TransportResult>;
  get(path: string, options?: RequestOptions): Promise<TransportResult>;
  patch(
    path: string,
    body: unknown,
    options?: RequestOptions,
  ): Promise<TransportResult>;
  delete(path: string, options?: RequestOptions): Promise<TransportResult>;
  postForm(
    path: string,
    formData: FormData,
    options?: RequestOptions,
  ): Promise<TransportResult>;
}

export interface TransportConfig {
  baseUrl: string;
  timeoutMs?: number;
  fetch?: typeof fetch;
  correlationId?: () => string;
}

export const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Creates an HTTP transport that never retries by itself.
 *
 * A transport result distinguishes a received response (even when its body is
 * unreadable) from a timeout or network failure, so callers can keep the
 * contract's "response lost" semantics separate from "service unavailable".
 */
export function createHttpTransport(config: TransportConfig): HttpTransport {
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchImpl = config.fetch ?? globalThis.fetch;
  const correlationId = config.correlationId ?? createCorrelationId;

  async function send(
    method: HttpMethod,
    path: string,
    body: unknown,
    options: RequestOptions | undefined,
    formData: FormData | undefined,
  ): Promise<TransportResult> {
    const controller = new AbortController();
    const requestTimeout = options?.timeoutMs ?? timeoutMs;
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, requestTimeout);

    const external = options?.signal;
    const abortFromCaller = () => controller.abort();
    if (external) {
      if (external.aborted) controller.abort();
      else external.addEventListener("abort", abortFromCaller);
    }

    const headers: Record<string, string> = {
      Accept: "application/json",
      "X-Correlation-ID": correlationId(),
      ...options?.headers,
    };
    let payload: BodyInit | undefined;
    if (formData) {
      payload = formData;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }

    let response: Response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers,
        body: payload,
        credentials: "omit",
        signal: controller.signal,
      });
    } catch {
      clearTimeout(timer);
      external?.removeEventListener("abort", abortFromCaller);
      return timedOut ? { kind: "timeout" } : { kind: "network" };
    }

    let text = "";
    let bodyReadable: boolean;
    try {
      text = await response.text();
      bodyReadable = text.trim() !== "";
    } catch {
      bodyReadable = false;
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", abortFromCaller);
    }

    const parsed = bodyReadable ? parseJson(text) : undefined;
    const bodyParsed = parsed !== undefined;
    return {
      kind: "response",
      response: {
        status: response.status,
        retryAfterSeconds: readRetryAfterSeconds(response.headers),
        bodyReadable: bodyParsed,
        body: parsed,
        envelope: bodyParsed ? parseSuccessEnvelope(parsed) : null,
        problem: bodyParsed ? parseProblem(parsed) : null,
      },
    };
  }

  return {
    request: (method, path, body, options) =>
      send(method, path, body, options, undefined),
    post: (path, body, options) => send("POST", path, body, options, undefined),
    get: (path, options) => send("GET", path, undefined, options, undefined),
    patch: (path, body, options) =>
      send("PATCH", path, body, options, undefined),
    delete: (path, options) =>
      send("DELETE", path, undefined, options, undefined),
    postForm: (path, formData, options) =>
      send("POST", path, undefined, options, formData),
  };
}

export function parseSuccessEnvelope(body: unknown): SuccessEnvelope | null {
  if (!isRecord(body) || body.success !== true) return null;
  return {
    message: typeof body.message === "string" ? body.message : undefined,
    data: isRecord(body.data) ? body.data : undefined,
  };
}

export function parseProblem(body: unknown): ProblemDetails | null {
  if (!isRecord(body) || body.success !== false || !isRecord(body.error))
    return null;

  const error = body.error;
  const validationErrors = Array.isArray(error.validationErrors)
    ? error.validationErrors.filter(
        (entry): entry is string => typeof entry === "string",
      )
    : undefined;

  return {
    type: typeof error.type === "string" ? error.type : undefined,
    title: typeof error.title === "string" ? error.title : undefined,
    status: typeof error.status === "number" ? error.status : undefined,
    detail: typeof error.detail === "string" ? error.detail : undefined,
    instance: typeof error.instance === "string" ? error.instance : undefined,
    validationErrors,
  };
}

export function readRetryHint(
  response: TransportResponse,
  fallbackSeconds: number,
): number {
  return response.retryAfterSeconds ?? fallbackSeconds;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function readRetryAfterSeconds(headers: Headers): number | null {
  const candidates = [
    headers.get("X-RateLimit-Retry-After"),
    headers.get("Retry-After"),
  ];
  for (const candidate of candidates) {
    if (candidate === null) continue;
    const seconds = Number(candidate);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  }
  return null;
}

function createCorrelationId(): string {
  const source = globalThis.crypto;
  if (source && typeof source.randomUUID === "function")
    return source.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

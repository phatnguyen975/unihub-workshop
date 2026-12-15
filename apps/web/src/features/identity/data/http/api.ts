import type {
  HttpMethod,
  HttpTransport,
  RequestOptions,
  TransportResult,
} from "../../../../shared/transport/http";
import type { SessionStore } from "./sessionStore";
import { parseAuthPayload } from "./wire";

export type RefreshOutcome = "ok" | "invalid" | "unavailable";

export interface ApiRequestOptions extends RequestOptions {
  auth?: boolean;
  retryOn401?: boolean;
}

export interface AuthorizedApi {
  request(
    method: HttpMethod,
    path: string,
    body?: unknown,
    options?: ApiRequestOptions,
  ): Promise<TransportResult>;
  postForm(
    path: string,
    formData: FormData,
    options?: ApiRequestOptions,
  ): Promise<TransportResult>;
  refresh(): Promise<RefreshOutcome>;
  readonly store: SessionStore;
}

const refreshPath = "/api/v1/auth/refresh";

/**
 * Adds bearer authentication and single-flight refresh-once-on-401.
 *
 * A mutation is only replayed when the caller opts in; password changes keep
 * retry disabled so a committed change is never silently repeated.
 */
export function createAuthorizedApi(
  transport: HttpTransport,
  store: SessionStore,
): AuthorizedApi {
  let refreshing: Promise<RefreshOutcome> | null = null;

  const refresh = async (): Promise<RefreshOutcome> => {
    const token = store.refreshToken();
    if (!token) return "invalid";
    const user = store.user();
    if (!user) return "invalid";

    const result = await transport.post(refreshPath, { refreshToken: token });
    if (result.kind !== "response") return "unavailable";
    if (result.response.status === 401) {
      store.clear();
      return "invalid";
    }
    if (result.response.status !== 200) return "unavailable";

    const payload = parseAuthPayload(result.response.envelope?.data);
    if (!payload) return "unavailable";
    store.write({ ...payload, user });
    return "ok";
  };

  const ensureRefresh = (): Promise<RefreshOutcome> => {
    if (!refreshing)
      refreshing = refresh().finally(() => {
        refreshing = null;
      });
    return refreshing;
  };

  const send = async (
    method: HttpMethod,
    path: string,
    body: unknown,
    options: ApiRequestOptions | undefined,
    formData: FormData | undefined,
  ): Promise<TransportResult> => {
    const auth = options?.auth ?? false;
    const withAuth = (): RequestOptions => {
      const headers = { ...options?.headers };
      if (auth) {
        const token = store.accessToken();
        if (token) headers.Authorization = `Bearer ${token}`;
      }
      return {
        signal: options?.signal,
        timeoutMs: options?.timeoutMs,
        headers,
      };
    };

    let result = formData
      ? await transport.postForm(path, formData, withAuth())
      : await transport.request(method, path, body, withAuth());

    if (
      auth &&
      options?.retryOn401 !== false &&
      result.kind === "response" &&
      result.response.status === 401 &&
      store.refreshToken()
    ) {
      const outcome = await ensureRefresh();
      if (outcome === "ok") {
        result = formData
          ? await transport.postForm(path, formData, withAuth())
          : await transport.request(method, path, body, withAuth());
      }
    }
    return result;
  };

  return {
    request: (method, path, body, options) =>
      send(method, path, body, options, undefined),
    postForm: (path, formData, options) =>
      send("POST", path, undefined, options, formData),
    refresh: ensureRefresh,
    store,
  };
}

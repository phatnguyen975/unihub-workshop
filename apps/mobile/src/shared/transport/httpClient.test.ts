import { ApiError } from "./apiError";
import { createHttpClient } from "./httpClient";

describe("createHttpClient", () => {
  it("unwraps standard ApiResponse success envelopes and attaches headers", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "OK",
          data: { id: "ws-1" },
          metadata: { traceId: "trace-1" },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
      getAccessToken: async () => "token-123",
      getLocale: () => "vi",
      createCorrelationId: () => "corr-1",
    });

    const result = await client.request<{ id: string }>("/api/v1/workshops");

    expect(result).toEqual({ id: "ws-1" });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://192.168.1.10:80/api/v1/workshops",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer token-123",
          "Accept-Language": "vi",
          "X-Correlation-ID": "corr-1",
        }),
      }),
    );
  });

  it("parses RFC 7807 error envelopes into ApiError", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            type: "urn:unihub:error:unauthorized",
            title: "Unauthorized",
            status: 401,
            detail: "Token expired",
          },
          metadata: { traceId: "trace-401" },
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/problem+json" },
        },
      ),
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
    });

    await expect(client.request("/api/v1/auth/public-key")).rejects.toEqual(
      expect.objectContaining({
        name: "ApiError",
        status: 401,
        type: "urn:unihub:error:unauthorized",
        detail: "Token expired",
        traceId: "trace-401",
      }),
    );
  });

  it("throws a network ApiError when fetch rejects", async () => {
    const fetchMock = jest.fn().mockRejectedValue(new TypeError("Offline"));

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
    });

    await expect(client.request("/api/v1/workshops")).rejects.toBeInstanceOf(
      ApiError,
    );
  });

  it("parses numeric Retry-After header into ApiError.retryAfterSeconds", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            type: "urn:unihub:error:rate-limited",
            title: "Too Many Requests",
            status: 429,
            detail: "Rate limit exceeded.",
          },
        }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/problem+json",
            "Retry-After": "45",
          },
        },
      ),
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
    });

    await expect(client.request("/api/v1/auth/login")).rejects.toEqual(
      expect.objectContaining({
        status: 429,
        retryAfterSeconds: 45,
      }),
    );
  });

  it("calls onUnauthorized once for concurrent 401 responses and retries with the refreshed token", async () => {
    let currentToken = "expired-token";
    const onUnauthorized = jest.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      currentToken = "fresh-token";
      return "fresh-token";
    });

    const fetchMock = jest.fn(
      async (_url: RequestInfo | URL, init?: RequestInit) => {
        const headers = init?.headers as Record<string, string>;
        if (headers.Authorization === "Bearer fresh-token") {
          return new Response(
            JSON.stringify({ success: true, data: { ok: true } }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response(
          JSON.stringify({
            success: false,
            error: {
              type: "urn:unihub:error:unauthorized",
              title: "Unauthorized",
              status: 401,
              detail: "Token expired",
            },
          }),
          {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          },
        );
      },
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
      getAccessToken: async () => currentToken,
      onUnauthorized,
    });

    const [first, second] = await Promise.all([
      client.request<{ ok: boolean }>("/api/v1/users/me"),
      client.request<{ ok: boolean }>("/api/v1/workshops"),
    ]);

    expect(first).toEqual({ ok: true });
    expect(second).toEqual({ ok: true });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("propagates 401 without looping when onUnauthorized returns null", async () => {
    const onUnauthorized = jest.fn(async () => null);
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            type: "urn:unihub:error:unauthorized",
            title: "Unauthorized",
            status: 401,
            detail: "Invalid token",
          },
        }),
        {
          status: 401,
          headers: { "Content-Type": "application/problem+json" },
        },
      ),
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
      getAccessToken: async () => "bad-token",
      onUnauthorized,
    });

    await expect(client.request("/api/v1/users/me")).rejects.toEqual(
      expect.objectContaining({ status: 401 }),
    );
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not invoke onUnauthorized when skipAuth or skipAuthRefresh is true", async () => {
    const onUnauthorized = jest.fn(async () => "new-token");
    const fetchMock = jest.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            success: false,
            error: {
              type: "urn:unihub:error:unauthorized",
              title: "Unauthorized",
              status: 401,
              detail: "Invalid credentials",
            },
          }),
          {
            status: 401,
            headers: { "Content-Type": "application/problem+json" },
          },
        ),
      ),
    );

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
      getAccessToken: async () => "token",
      onUnauthorized,
    });

    await expect(
      client.request("/api/v1/auth/login", { skipAuth: true }),
    ).rejects.toEqual(expect.objectContaining({ status: 401 }));
    await expect(
      client.request("/api/v1/auth/logout", { skipAuthRefresh: true }),
    ).rejects.toEqual(expect.objectContaining({ status: 401 }));

    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it("passes FormData body directly without JSON-stringifying or forcing application/json", async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          message: "Avatar updated",
          data: { id: "u-1" },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    const formData = new FormData();
    formData.append("file", {
      uri: "file:///avatar.jpg",
      name: "avatar.jpg",
      type: "image/jpeg",
    } as unknown as Blob);

    const client = createHttpClient({
      baseUrl: "http://192.168.1.10:80",
      fetchImpl: fetchMock,
      getAccessToken: async () => "token-123",
    });

    const result = await client.request<{ id: string }>(
      "/api/v1/users/me/avatar",
      {
        method: "POST",
        body: formData,
      },
    );

    expect(result).toEqual({ id: "u-1" });
    const callInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(callInit.body).toBe(formData);
    const headers = callInit.headers as Record<string, string>;
    expect(headers["Content-Type"]).toBeUndefined();
    expect(headers.Authorization).toBe("Bearer token-123");
  });
});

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
});

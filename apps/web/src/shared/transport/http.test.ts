import { describe, expect, it, vi } from "vitest";
import {
  createHttpTransport,
  parseProblem,
  parseSuccessEnvelope,
} from "./http";

function reply(
  status: number,
  body: string,
  headers: Record<string, string> = {},
  readBody: () => Promise<string> = async () => body,
): Response {
  return {
    status,
    headers: new Headers(headers),
    text: readBody,
  } as Response;
}

function fetchReturning(response: Response) {
  return vi.fn(async () => response) as unknown as typeof fetch;
}

describe("HTTP transport", () => {
  it("sends a JSON POST with a correlation ID and parses a success envelope", async () => {
    const fetchImpl = fetchReturning(
      reply(201, JSON.stringify({ success: true, data: { userId: "u1" } })),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost/",
      fetch: fetchImpl,
      correlationId: () => "correlation-1",
    });

    const result = await transport.post("/api/v1/auth/register", {
      email: "student@university.edu",
    });

    expect(result.kind).toBe("response");
    if (result.kind !== "response") return;
    expect(result.response.status).toBe(201);
    expect(result.response.envelope).toEqual({
      message: undefined,
      data: { userId: "u1" },
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = (
      fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls[0];
    expect(url).toBe("http://localhost/api/v1/auth/register");
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ email: "student@university.edu" }));
    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.get("X-Correlation-ID")).toBe("correlation-1");
    expect(headers.get("Authorization")).toBeNull();
  });

  it("parses an RFC 7807 problem body", async () => {
    const fetchImpl = fetchReturning(
      reply(
        409,
        JSON.stringify({
          success: false,
          error: {
            type: "urn:unihub:error:conflict",
            title: "Conflict",
            status: 409,
            detail: "Account is already active.",
            validationErrors: ["otp: Invalid"],
          },
        }),
      ),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/api/v1/auth/otp/resend", {});
    if (result.kind !== "response") throw new Error("expected response");

    expect(result.response.problem?.type).toBe("urn:unihub:error:conflict");
    expect(result.response.problem?.validationErrors).toEqual(["otp: Invalid"]);
  });

  it("prefers X-RateLimit-Retry-After, then Retry-After", async () => {
    const fetchImpl = fetchReturning(
      reply(429, "", {
        "Retry-After": "20",
        "X-RateLimit-Retry-After": "7",
      }),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    if (result.kind !== "response") throw new Error("expected response");
    expect(result.response.retryAfterSeconds).toBe(7);
  });

  it("falls back to Retry-After when the rate-limit header is absent", async () => {
    const fetchImpl = fetchReturning(reply(429, "", { "Retry-After": "20" }));
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    if (result.kind !== "response") throw new Error("expected response");
    expect(result.response.retryAfterSeconds).toBe(20);
  });

  it("keeps a received response when its body cannot be read", async () => {
    const fetchImpl = fetchReturning(
      reply(201, "", {}, async () => {
        throw new Error("body aborted");
      }),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    if (result.kind !== "response") throw new Error("expected response");
    expect(result.response.status).toBe(201);
    expect(result.response.bodyReadable).toBe(false);
    expect(result.response.envelope).toBeNull();
  });

  it("does not treat malformed JSON as a success envelope", async () => {
    const fetchImpl = fetchReturning(reply(201, "{ malformed"));
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    if (result.kind !== "response") throw new Error("expected response");
    expect(result.response.bodyReadable).toBe(false);
    expect(result.response.envelope).toBeNull();
  });

  it("reports a network failure without retrying", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new TypeError("network down");
    }) as unknown as typeof fetch;
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    expect(result).toEqual({ kind: "network" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("aborts a request that exceeds its timeout", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    ) as unknown as typeof fetch;
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
      timeoutMs: 5,
    });

    const result = await transport.post("/x", {});
    expect(result).toEqual({ kind: "timeout" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("reports a caller abort as unavailable without retrying", async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError")),
          );
        }),
    ) as unknown as typeof fetch;
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });
    const controller = new AbortController();

    const pending = transport.post("/x", {}, { signal: controller.signal });
    controller.abort();

    await expect(pending).resolves.toEqual({ kind: "network" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("does not retry any mutation response", async () => {
    const fetchImpl = fetchReturning(reply(503, ""));
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    const result = await transport.post("/x", {});
    expect(result.kind).toBe("response");
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("sends GET without a body or JSON content type", async () => {
    const fetchImpl = fetchReturning(
      reply(200, JSON.stringify({ success: true, data: { id: "u1" } })),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    await transport.get("/api/v1/users/me", {
      headers: { Authorization: "Bearer access-1" },
    });

    const [, init] = (
      fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls[0];
    expect(init.method).toBe("GET");
    expect(init.body).toBeUndefined();
    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBeNull();
    expect(headers.get("Authorization")).toBe("Bearer access-1");
  });

  it("sends PATCH and DELETE with the expected methods", async () => {
    const fetchImpl = fetchReturning(reply(204, ""));
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });

    await transport.patch("/api/v1/users/me", { fullName: "Alice" });
    await transport.delete("/api/v1/auth/sessions/s1");

    const calls = (
      fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls;
    expect(calls[0][1].method).toBe("PATCH");
    expect(calls[0][1].body).toBe(JSON.stringify({ fullName: "Alice" }));
    expect(calls[1][1].method).toBe("DELETE");
    expect(calls[1][1].body).toBeUndefined();
  });

  it("sends multipart form data without overriding its content type", async () => {
    const fetchImpl = fetchReturning(
      reply(200, JSON.stringify({ success: true })),
    );
    const transport = createHttpTransport({
      baseUrl: "http://localhost",
      fetch: fetchImpl,
    });
    const form = new FormData();
    form.append("file", new File(["avatar"], "avatar.png"));

    await transport.postForm("/api/v1/users/me/avatar", form);

    const [, init] = (
      fetchImpl as unknown as { mock: { calls: [string, RequestInit][] } }
    ).mock.calls[0];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(form);
    const headers = new Headers(init.headers);
    expect(headers.get("Content-Type")).toBeNull();
  });
});

describe("envelope parsers", () => {
  it("rejects a body without success=true", () => {
    expect(parseSuccessEnvelope({ data: {} })).toBeNull();
    expect(parseSuccessEnvelope(null)).toBeNull();
    expect(parseSuccessEnvelope([])).toBeNull();
  });

  it("rejects a body without success=false and an error object", () => {
    expect(parseProblem({ error: {} })).toBeNull();
    expect(parseProblem({ success: false })).toBeNull();
    expect(parseProblem("problem")).toBeNull();
  });
});

import { describe, expect, it, vi } from "vitest";
import type {
  HttpTransport,
  TransportResult,
} from "../../../../shared/transport/http";
import { AccessError } from "../../services/contract";
import { createHttpOnboardingService } from "./onboardingService";

function success(status: number): TransportResult {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds: null,
      bodyReadable: true,
      body: { success: true },
      envelope: { message: undefined, data: undefined },
      problem: null,
    },
  };
}

function failure(status: number, retryAfterSeconds: number | null = null) {
  return {
    kind: "response",
    response: {
      status,
      retryAfterSeconds,
      bodyReadable: false,
      body: undefined,
      envelope: null,
      problem: null,
    },
  } satisfies TransportResult;
}

function transportFor(result: TransportResult) {
  const post = vi.fn(async () => result);
  return { transport: { post } as unknown as HttpTransport, post };
}

describe("HTTP onboarding service", () => {
  it("sends the approved register payload with trimmed values", async () => {
    const { transport, post } = transportFor(success(201));
    const service = createHttpOnboardingService(transport);

    await service.registerStudent(
      "  Alice Nguyen ",
      " student@university.edu ",
      "StrongPass1!",
      () => true,
    );

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/api/v1/auth/register", {
      email: "student@university.edu",
      password: "StrongPass1!",
      fullName: "Alice Nguyen",
    });
  });

  it("sends the activation payload with a trimmed code", async () => {
    const { transport, post } = transportFor(success(200));
    const service = createHttpOnboardingService(transport);

    await expect(
      service.activateStudent(
        " student@university.edu ",
        " 084201 ",
        () => true,
      ),
    ).resolves.toBe(true);
    expect(post).toHaveBeenCalledWith("/api/v1/auth/activate", {
      email: "student@university.edu",
      otp: "084201",
    });
  });

  it("always sends the explicit ACTIVATION purpose on resend", async () => {
    const { transport, post } = transportFor(success(200));
    const service = createHttpOnboardingService(transport);

    await expect(
      service.resendStudentActivation("student@university.edu", () => true),
    ).resolves.toBe(true);
    expect(post).toHaveBeenCalledWith("/api/v1/auth/otp/resend", {
      email: "student@university.edu",
      purpose: "ACTIVATION",
    });
  });

  it("keeps one mutation in flight per email", async () => {
    let resolve!: (result: TransportResult) => void;
    const post = vi.fn(
      () => new Promise<TransportResult>((done) => (resolve = done)),
    );
    const service = createHttpOnboardingService({
      post,
    } as unknown as HttpTransport);

    const pending = service.registerStudent(
      "Alice",
      "Student@University.edu",
      "StrongPass1!",
      () => true,
    );

    await expect(
      service.activateStudent("student@university.edu", "084201", () => true),
    ).rejects.toMatchObject({ kind: "inFlight" });

    resolve(success(201));
    await expect(pending).resolves.toBeUndefined();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("drops a result for a stale attempt without mutating state", async () => {
    let resolve!: (result: TransportResult) => void;
    const post = vi.fn(
      () => new Promise<TransportResult>((done) => (resolve = done)),
    );
    const service = createHttpOnboardingService({
      post,
    } as unknown as HttpTransport);
    let current = true;

    const pending = service.activateStudent(
      "student@university.edu",
      "084201",
      () => current,
    );
    current = false;
    resolve(success(200));

    await expect(pending).resolves.toBe(false);
  });

  it("does not send when the attempt is already stale", async () => {
    const { transport, post } = transportFor(success(201));
    const service = createHttpOnboardingService(transport);

    await service.registerStudent(
      "Alice",
      "student@university.edu",
      "StrongPass1!",
      () => false,
    );

    expect(post).not.toHaveBeenCalled();
  });

  it("maps active resend and rate-limit hints to typed errors", async () => {
    const active = transportFor(failure(409));
    await expect(
      createHttpOnboardingService(active.transport).resendStudentActivation(
        "active@university.edu",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: "active" });

    const rate = transportFor(failure(429, 8));
    const error = await createHttpOnboardingService(rate.transport)
      .activateStudent("student@university.edu", "084201", () => true)
      .catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(AccessError);
    expect(error).toMatchObject({ kind: "rate", retryAfterSeconds: 8 });
  });

  it("never retries a failed mutation", async () => {
    const { transport, post } = transportFor(failure(503));
    const service = createHttpOnboardingService(transport);

    await expect(
      service.registerStudent(
        "Alice",
        "student@university.edu",
        "StrongPass1!",
        () => true,
      ),
    ).rejects.toMatchObject({ kind: "unavailable" });
    expect(post).toHaveBeenCalledTimes(1);
  });
});

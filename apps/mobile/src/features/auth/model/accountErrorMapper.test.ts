import { ApiError } from "@/shared/transport";
import { mapAccountError } from "./accountErrorMapper";

describe("mapAccountError", () => {
  it("maps network errors", () => {
    const mapped = mapAccountError(
      new ApiError({
        status: 0,
        type: "urn:unihub:error:network",
        title: "Network",
        detail: "Offline",
        isNetworkError: true,
      }),
    );
    expect(mapped.messageKey).toBe("errors.network");
    expect(mapped.isNetworkError).toBe(true);
  });

  it("maps 422 validation errors into field-specific keys", () => {
    const incorrectCurrent = mapAccountError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Validation failed",
        validationErrors: ["currentPassword: Current password is incorrect."],
      }),
    );
    expect(incorrectCurrent.messageKey).toBe(
      "account.password.error.incorrectCurrent",
    );
    expect(incorrectCurrent.field).toBe("currentPassword");

    const badPhone = mapAccountError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Validation failed",
        validationErrors: ["phoneNumber: must match international format"],
      }),
    );
    expect(badPhone.messageKey).toBe("account.profile.validation.phoneInvalid");
    expect(badPhone.field).toBe("phoneNumber");

    const tooLargeAvatar = mapAccountError(
      new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Validation failed",
        validationErrors: ["file: File size exceeds the 5MB maximum limit."],
      }),
    );
    expect(tooLargeAvatar.messageKey).toBe("account.avatar.errorTooLarge");
  });

  it("maps 400, 404, 429, 503 with retryAfterSeconds", () => {
    expect(
      mapAccountError(
        new ApiError({
          status: 400,
          type: "urn:unihub:error:bad-request",
          title: "Bad Request",
          detail: "Invalid cursor",
        }),
      ).messageKey,
    ).toBe("account.error.badRequest");

    expect(
      mapAccountError(
        new ApiError({
          status: 404,
          type: "urn:unihub:error:not-found",
          title: "Not Found",
          detail: "Session missing",
        }),
      ).messageKey,
    ).toBe("account.sessions.alreadyRevoked");

    const rateLimited = mapAccountError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Limit exceeded",
        retryAfterSeconds: 20,
      }),
    );
    expect(rateLimited.messageKey).toBe("account.error.rateLimited");
    expect(rateLimited.retryAfterSeconds).toBe(20);

    const unavailable = mapAccountError(
      new ApiError({
        status: 503,
        type: "urn:unihub:error:service-unavailable",
        title: "Service Unavailable",
        detail: "Redis down",
        retryAfterSeconds: 30,
      }),
    );
    expect(unavailable.messageKey).toBe("account.error.serviceUnavailable");
    expect(unavailable.retryAfterSeconds).toBe(30);
  });
});

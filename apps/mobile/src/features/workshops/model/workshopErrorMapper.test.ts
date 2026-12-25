import { ApiError } from "@/shared/transport";
import { translate } from "@/shared/i18n";
import {
  formatWorkshopErrorMessage,
  mapWorkshopError,
} from "./workshopErrorMapper";

describe("mapWorkshopError", () => {
  it("maps 404 detail to access-loss state", () => {
    const error = new ApiError({
      status: 404,
      type: "urn:unihub:error:not-found",
      title: "Not Found",
      detail: "Workshop not found.",
    });

    expect(mapWorkshopError(error, "detail")).toEqual({
      messageKey: "workshops.error.unavailable",
      canRetry: false,
      action: "back-to-list",
    });
  });

  it("maps 403 to forbidden", () => {
    const error = new ApiError({
      status: 403,
      type: "urn:unihub:error:forbidden",
      title: "Forbidden",
      detail: "Forbidden",
    });

    expect(mapWorkshopError(error, "list")).toEqual({
      messageKey: "workshops.error.forbidden",
      canRetry: false,
      action: "none",
    });
  });

  it("maps 429 and 503 with retryAfterSeconds", () => {
    const mapped = mapWorkshopError(
      new ApiError({
        status: 429,
        type: "urn:unihub:error:rate-limited",
        title: "Too Many Requests",
        detail: "Slow down",
        retryAfterSeconds: 20,
      }),
      "list",
    );

    expect(
      formatWorkshopErrorMessage(mapped, (key) => translate("en", key)),
    ).toBe("Too many requests. Please wait and try again. Try again in 20s.");
  });

  it("maps network errors as retryable", () => {
    const mapped = mapWorkshopError(
      new ApiError({
        status: 0,
        type: "urn:unihub:error:network",
        title: "Network Error",
        detail: "Offline",
        isNetworkError: true,
      }),
      "list",
    );

    expect(mapped).toEqual({
      messageKey: "errors.network",
      canRetry: true,
      action: "none",
    });
  });
});

import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { OfflineReadinessEvaluation } from "../model/readiness";
import { ReadinessHeroCard } from "./ReadinessHeroCard";

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe("ReadinessHeroCard", () => {
  const readyState: OfflineReadinessEvaluation = {
    status: "ready",
    missingKey: false,
    missingWorkshop: false,
    staleKey: false,
    staleWorkshop: false,
    hasRetainedCache: true,
    keyFingerprint: "a3f4c2e1…c4d3e2f1",
    keyFetchedAt: "2026-12-25T10:00:00Z",
    workshopSyncedAt: "2026-12-25T11:00:00Z",
    lastFailure: null,
  };

  it("renders Ready state with fingerprint, disabled scan CTA, and refresh action", async () => {
    const onPrepare = jest.fn();
    await render(
      wrap(
        <ReadinessHeroCard
          readiness={readyState}
          isOnline
          preparing={false}
          onPrepare={onPrepare}
        />,
      ),
    );

    expect(screen.getByText("Ready for Offline Check-in")).toBeTruthy();
    expect(screen.getByText(/a3f4c2e1…c4d3e2f1/)).toBeTruthy();
    expect(screen.getByText("Start QR Check-in")).toBeTruthy();
    expect(
      screen.getByText("QR scanner will be enabled in the next capability."),
    ).toBeTruthy();

    fireEvent.press(screen.getByText("Refresh Offline Data"));
    expect(onPrepare).toHaveBeenCalledTimes(1);
  });

  it("renders Needs Prep state with Prepare for Offline CTA", async () => {
    const onPrepare = jest.fn();
    await render(
      wrap(
        <ReadinessHeroCard
          readiness={{
            ...readyState,
            status: "needs-prep",
            missingKey: true,
            hasRetainedCache: false,
            keyFingerprint: null,
            keyFetchedAt: null,
          }}
          isOnline
          preparing={false}
          onPrepare={onPrepare}
        />,
      ),
    );

    expect(screen.getByText("Preparation Required")).toBeTruthy();
    expect(
      screen.getByText("Verification key not downloaded yet."),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Prepare for Offline"));
    expect(onPrepare).toHaveBeenCalledTimes(1);
  });

  it("renders Failed state with retry CTA and retained cache notice", async () => {
    const onPrepare = jest.fn();
    await render(
      wrap(
        <ReadinessHeroCard
          readiness={{
            ...readyState,
            status: "failed",
            lastFailure: {
              failedSteps: ["public-key"],
              messageKey: "attendance.prep.error.serviceUnavailable",
              retryAfterSeconds: 30,
            },
          }}
          isOnline
          preparing={false}
          onPrepare={onPrepare}
        />,
      ),
    );

    expect(screen.getByText("Preparation Failed")).toBeTruthy();
    expect(screen.getByText(/Try again in 30s/)).toBeTruthy();
    expect(
      screen.getByText(
        "Previous valid offline cache is still retained on this device.",
      ),
    ).toBeTruthy();
    fireEvent.press(screen.getByText("Retry Preparation"));
    expect(onPrepare).toHaveBeenCalledTimes(1);
  });

  it("renders read-only notice for COMPLETED workshops", async () => {
    await render(
      wrap(
        <ReadinessHeroCard
          readiness={{ ...readyState, status: "completed-readonly" }}
          isOnline
          preparing={false}
          onPrepare={jest.fn()}
        />,
      ),
    );

    expect(screen.getByText("Workshop Completed")).toBeTruthy();
    expect(screen.queryByText("Prepare for Offline")).toBeNull();
  });
});

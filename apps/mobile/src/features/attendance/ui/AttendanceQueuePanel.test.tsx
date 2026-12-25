import { render, screen, fireEvent } from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { SyncQueueRecord } from "../model/ticketCaptureTypes";
import { AttendanceQueuePanel } from "./AttendanceQueuePanel";

const SAMPLE_ENTRIES: readonly SyncQueueRecord[] = [
  {
    syncId: "s-1",
    ownerUserId: "staff-1",
    workshopId: "ws-1",
    registrationId: "abcd1234-0000-4000-8000-000000000001",
    scannedAt: "2026-12-26T09:00:00Z",
    syncStatus: "PENDING",
  },
  {
    syncId: "s-2",
    ownerUserId: "staff-1",
    workshopId: "ws-1",
    registrationId: "efgh5678-0000-4000-8000-000000000002",
    scannedAt: "2026-12-26T09:01:00Z",
    syncStatus: "SUCCESS",
  },
];

describe("AttendanceQueuePanel", () => {
  it("renders summary counts, filters rows, and triggers Sync Now", async () => {
    const onSyncNow = jest.fn();

    await render(
      <ThemeProvider initialPreference="light">
        <I18nProvider initialLocale="en">
          <AttendanceQueuePanel
            entries={SAMPLE_ENTRIES}
            counts={{
              locallyRecorded: 2,
              pendingSync: 1,
              pending: 1,
              synced: 1,
              issues: 0,
              failed: 0,
            }}
            isOnline
            loading={false}
            syncing={false}
            progress={null}
            lastResult={null}
            syncError={null}
            onSyncNow={onSyncNow}
          />
        </I18nProvider>
      </ThemeProvider>,
    );

    expect(screen.getByText("Ticket #ABCD1234")).toBeTruthy();
    expect(screen.getByText("Ticket #EFGH5678")).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Sync Now" }));
    expect(onSyncNow).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByRole("button", { name: "Issues" }));
    expect(screen.getByText("No scans match this filter")).toBeTruthy();
  });

  it("shows offline helper and disables Sync Now when offline", async () => {
    await render(
      <ThemeProvider initialPreference="light">
        <I18nProvider initialLocale="en">
          <AttendanceQueuePanel
            entries={SAMPLE_ENTRIES}
            counts={{
              locallyRecorded: 2,
              pendingSync: 1,
              pending: 1,
              synced: 1,
              issues: 0,
              failed: 0,
            }}
            isOnline={false}
            loading={false}
            syncing={false}
            progress={null}
            lastResult={null}
            syncError={null}
            onSyncNow={jest.fn()}
          />
        </I18nProvider>
      </ThemeProvider>,
    );

    expect(
      screen.getByText("Connect to the internet to sync scans."),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Sync Now" }).props.accessibilityState
        .disabled,
    ).toBe(true);
  });
});

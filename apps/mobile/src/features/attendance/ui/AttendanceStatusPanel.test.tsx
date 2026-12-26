import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type {
  AttendanceDisplayMetrics,
  RecentScan,
} from "../model/attendanceMonitoringTypes";
import { AttendanceStatusPanel } from "./AttendanceStatusPanel";

function renderWithProviders(
  ui: React.ReactElement,
  locale: "en" | "vi" = "en",
) {
  return render(
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale={locale}>{ui}</I18nProvider>
    </ThemeProvider>,
  );
}

const sampleMetrics: AttendanceDisplayMetrics = {
  checkedInCount: 12,
  capacity: 100,
  confirmedCount: 32,
  checkInPercentage: 37.5,
  isLiveOverride: false,
  lastSyncedAt: "2026-12-26T09:00:00Z",
};

const sampleScans: readonly RecentScan[] = [
  {
    id: "c342b3a0-3510-4b19-9671-fdff8b653193",
    registrationId: "5adb6f71-8e23-4e63-8c46-c836f6c64881",
    checkedInAt: "2026-12-26T09:04:02Z",
    createdAt: "2026-12-26T09:08:00Z",
    student: {
      id: "11111111-1111-4111-8111-111111111111",
      fullName: "Nguyen Van A",
      studentNumber: "SE123456",
    },
  },
  {
    id: "56f3c9d9-49f1-42c8-9aaa-13a6a7e0e8ee",
    registrationId: "7b86ced9-d9c6-4efc-a629-9583b439483d",
    checkedInAt: "2026-12-26T09:03:11Z",
    createdAt: "2026-12-26T09:09:00Z",
  },
];

describe("AttendanceStatusPanel", () => {
  it("renders dual KPI cards separating Server Confirmed and Local Pending with recentScans", async () => {
    const onOpenQueue = jest.fn();
    const onRefresh = jest.fn();

    await renderWithProviders(
      <AttendanceStatusPanel
        metrics={sampleMetrics}
        recentScans={sampleScans}
        pendingSyncCount={3}
        isOnline={true}
        connectionState="connected"
        loading={false}
        refreshing={false}
        error={null}
        onRefresh={onRefresh}
        onOpenQueue={onOpenQueue}
        onBackToWorkshops={jest.fn()}
      />,
    );

    expect(screen.getByText("Server Confirmed")).toBeTruthy();
    expect(screen.getByText("12")).toBeTruthy();
    expect(screen.getByText("37.5% checked in")).toBeTruthy();
    expect(screen.getByText("Local Pending")).toBeTruthy();
    expect(screen.getByText("3")).toBeTruthy();
    expect(screen.getByText("Not yet included in server total")).toBeTruthy();
    expect(screen.getByText("Live")).toBeTruthy();

    expect(screen.getByText("Nguyen Van A")).toBeTruthy();
    expect(screen.getByText("SE123456")).toBeTruthy();
    expect(screen.getByText("Ticket #7b86ced9")).toBeTruthy();

    await fireEvent.press(screen.getByText("View queue"));
    expect(onOpenQueue).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByLabelText("Refresh"));
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });

  it("shows live override hint when SSE count leads replica summary", async () => {
    await renderWithProviders(
      <AttendanceStatusPanel
        metrics={{ ...sampleMetrics, checkedInCount: 15, isLiveOverride: true }}
        recentScans={[]}
        pendingSyncCount={0}
        isOnline={true}
        connectionState="connected"
        loading={false}
        refreshing={false}
        error={null}
        onRefresh={jest.fn()}
        onOpenQueue={jest.fn()}
        onBackToWorkshops={jest.fn()}
      />,
    );

    expect(screen.getByText("15")).toBeTruthy();
    expect(
      screen.getByText("Live count updated ahead of replica summary."),
    ).toBeTruthy();
    expect(screen.getByText("No confirmed check-ins yet.")).toBeTruthy();
  });

  it("shows offline banner while keeping Local Pending visible", async () => {
    await renderWithProviders(
      <AttendanceStatusPanel
        metrics={sampleMetrics}
        recentScans={[]}
        pendingSyncCount={2}
        isOnline={false}
        connectionState="offline"
        loading={false}
        refreshing={false}
        error={null}
        onRefresh={jest.fn()}
        onOpenQueue={jest.fn()}
        onBackToWorkshops={jest.fn()}
      />,
    );

    expect(screen.getByText("Offline — Showing last synced data")).toBeTruthy();
    expect(screen.getByText("2")).toBeTruthy();
  });

  it("shows forbidden card with Back to Workshops action and preserves Local Pending", async () => {
    const onBackToWorkshops = jest.fn();

    await renderWithProviders(
      <AttendanceStatusPanel
        metrics={null}
        recentScans={[]}
        pendingSyncCount={4}
        isOnline={true}
        connectionState="error"
        loading={false}
        refreshing={false}
        error={{
          kind: "forbidden",
          messageKey: "attendance.monitoring.error.forbidden",
          canRetry: false,
          closeStream: true,
        }}
        onRefresh={jest.fn()}
        onOpenQueue={jest.fn()}
        onBackToWorkshops={onBackToWorkshops}
      />,
    );

    expect(
      screen.getByText(
        "You are not assigned to view attendance for this workshop. Local scans are preserved.",
      ),
    ).toBeTruthy();
    expect(screen.getByText("4")).toBeTruthy();

    await fireEvent.press(screen.getByText("Back to Workshops"));
    expect(onBackToWorkshops).toHaveBeenCalledTimes(1);
  });

  it("renders Vietnamese copy accurately", async () => {
    await renderWithProviders(
      <AttendanceStatusPanel
        metrics={null}
        recentScans={[]}
        pendingSyncCount={0}
        isOnline={false}
        connectionState="offline"
        loading={false}
        refreshing={false}
        error={null}
        onRefresh={jest.fn()}
        onOpenQueue={jest.fn()}
        onBackToWorkshops={jest.fn()}
      />,
      "vi",
    );

    expect(screen.getByText("Đã xác nhận trên hệ thống")).toBeTruthy();
    expect(screen.getByText("Chờ đồng bộ trên máy")).toBeTruthy();
    expect(
      screen.getByText(
        "Ngoại tuyến — Chưa có dữ liệu máy chủ. Hãy kết nối mạng để tải.",
      ),
    ).toBeTruthy();
  });
});

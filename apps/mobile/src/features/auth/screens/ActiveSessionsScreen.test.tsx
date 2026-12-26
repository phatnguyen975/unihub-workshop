import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { ActiveSession, SessionsPage } from "../model/accountTypes";
import { ActiveSessionsScreen } from "./ActiveSessionsScreen";

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

const currentSession: ActiveSession = {
  id: "s-current",
  deviceInfo: "UniHub Mobile on Pixel 8",
  ipAddress: "14.232.10.2",
  createdAt: "2026-12-26T01:00:00Z",
  isCurrentSession: true,
};

const remoteSession: ActiveSession = {
  id: "s-remote",
  deviceInfo: "Chrome on Windows 11",
  ipAddress: "118.69.182.40",
  createdAt: "2026-12-25T10:00:00Z",
  isCurrentSession: false,
};

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe("ActiveSessionsScreen", () => {
  it("highlights current session without revoke button and confirms remote revoke", async () => {
    const listSessions = jest.fn(async (): Promise<SessionsPage> => ({
      items: [currentSession, remoteSession],
      cursor: { hasMore: false },
    }));
    const revokeSession = jest.fn(async () => undefined);
    const revokeOtherSessions = jest.fn(async () => undefined);

    await render(
      wrap(
        <ActiveSessionsScreen
          isOnline
          onListSessions={listSessions}
          onRevokeSession={revokeSession}
          onRevokeOtherSessions={revokeOtherSessions}
          onBack={jest.fn()}
        />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText("UniHub Mobile on Pixel 8")).toBeTruthy();
      expect(screen.getByText("Chrome on Windows 11")).toBeTruthy();
    });

    expect(screen.getByText("Current device")).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: "Revoke session for UniHub Mobile on Pixel 8",
      }),
    ).toBeNull();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Revoke session for Chrome on Windows 11",
      }),
    );
    expect(screen.getByText("Revoke session?")).toBeTruthy();
    expect(revokeSession).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole("button", { name: "Revoke" }));
    await waitFor(() => {
      expect(revokeSession).toHaveBeenCalledWith("s-remote");
    });
  });

  it("shows empty message when only current session is active", async () => {
    await render(
      wrap(
        <ActiveSessionsScreen
          isOnline
          onListSessions={async () => ({
            items: [currentSession],
            cursor: { hasMore: false },
          })}
          onRevokeSession={jest.fn(async () => undefined)}
          onRevokeOtherSessions={jest.fn(async () => undefined)}
          onBack={jest.fn()}
        />,
      ),
    );

    await waitFor(() => {
      expect(screen.getByText("No other active sessions.")).toBeTruthy();
    });
  });
});

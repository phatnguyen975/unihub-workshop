import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { AuthUser } from "../model/authTypes";
import { AccountScreen } from "./AccountScreen";

jest.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
  })),
  requestCameraPermissionsAsync: jest.fn(async () => ({
    granted: true,
    canAskAgain: true,
  })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: "light" },
  NotificationFeedbackType: {
    Success: "success",
    Warning: "warning",
    Error: "error",
  },
}));

const sampleUser: AuthUser = {
  id: "user-1",
  email: "staff@unihub.edu",
  fullName: "Minh Tran",
  role: "STAFF",
  phoneNumber: "+84912345678",
  organizationId: "org-uuid-should-not-show",
};

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe("AccountScreen", () => {
  it("renders initials fallback, STAFF badge, organization name, and omits raw organizationId", async () => {
    await render(
      wrap(
        <AccountScreen
          user={sampleUser}
          organizationName="Computer Science Club"
          isOnline
          pendingSyncCount={0}
          onRefresh={jest.fn(async () => undefined)}
          onUploadAvatar={jest.fn(async () => sampleUser)}
          onEditProfile={jest.fn()}
          onChangePassword={jest.fn()}
          onOpenSessions={jest.fn()}
          onGoToWorkshops={jest.fn()}
          onSignOut={jest.fn(async () => undefined)}
        />,
      ),
    );

    expect(screen.getByText("MT")).toBeTruthy();
    expect(screen.getByText("Minh Tran")).toBeTruthy();
    expect(screen.getByText("staff@unihub.edu")).toBeTruthy();
    expect(screen.getByText("STAFF")).toBeTruthy();
    expect(screen.getByText("Computer Science Club")).toBeTruthy();
    expect(screen.queryByText("org-uuid-should-not-show")).toBeNull();
  });

  it("shows offline badge and disables edit/security actions while allowing theme/language toggles", async () => {
    await render(
      wrap(
        <AccountScreen
          user={sampleUser}
          isOnline={false}
          pendingSyncCount={0}
          onRefresh={jest.fn(async () => undefined)}
          onUploadAvatar={jest.fn(async () => sampleUser)}
          onEditProfile={jest.fn()}
          onChangePassword={jest.fn()}
          onOpenSessions={jest.fn()}
          onGoToWorkshops={jest.fn()}
          onSignOut={jest.fn(async () => undefined)}
        />,
      ),
    );

    expect(screen.getByText("Offline")).toBeTruthy();
    expect(
      screen.getByText("Offline — Connect to edit profile or manage security."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Tiếng Việt" }));
    expect(screen.getByText("Tài khoản")).toBeTruthy();
  });

  it("shows unsent queue guard modal on Sign Out when pendingSyncCount > 0 and preserves flow", async () => {
    const onSignOut = jest.fn(async () => undefined);
    const onGoToWorkshops = jest.fn();

    await render(
      wrap(
        <AccountScreen
          user={sampleUser}
          isOnline
          pendingSyncCount={3}
          onRefresh={jest.fn(async () => undefined)}
          onUploadAvatar={jest.fn(async () => sampleUser)}
          onEditProfile={jest.fn()}
          onChangePassword={jest.fn()}
          onOpenSessions={jest.fn()}
          onGoToWorkshops={onGoToWorkshops}
          onSignOut={onSignOut}
        />,
      ),
    );

    await fireEvent.press(screen.getByRole("button", { name: "Sign Out" }));

    expect(screen.getByText("Unsent scans on this device")).toBeTruthy();
    expect(
      screen.getByText(
        "3 attendance scan(s) have not synced yet. Signing out keeps them saved on this device for your account.",
      ),
    ).toBeTruthy();
    expect(onSignOut).not.toHaveBeenCalled();

    await fireEvent.press(
      screen.getByRole("button", { name: "Sign Out Anyway" }),
    );
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});

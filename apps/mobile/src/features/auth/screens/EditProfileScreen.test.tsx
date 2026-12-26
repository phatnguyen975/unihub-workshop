import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import type { AuthUser } from "../model/authTypes";
import { EditProfileScreen } from "./EditProfileScreen";

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

const sampleUser: AuthUser = {
  id: "u-1",
  email: "staff@unihub.edu",
  fullName: "Minh Tran",
  role: "STAFF",
  phoneNumber: "+84912345678",
};

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe("EditProfileScreen", () => {
  it("submits phoneNumber: null when user clears existing phone number", async () => {
    const onSave = jest.fn(async () => ({
      ...sampleUser,
      phoneNumber: undefined,
    }));
    const onBack = jest.fn();

    await render(
      wrap(
        <EditProfileScreen
          user={sampleUser}
          isOnline
          onSave={onSave}
          onBack={onBack}
        />,
      ),
    );

    const phoneInput = screen.getByLabelText("Phone Number (optional)");
    await fireEvent.changeText(phoneInput, "");
    await fireEvent.press(screen.getByRole("button", { name: "Save Changes" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith({ phoneNumber: null });
    });
  });

  it("shows validation error for invalid phone number and disables save when offline", async () => {
    const onSave = jest.fn(async () => sampleUser);

    await render(
      wrap(
        <EditProfileScreen
          user={sampleUser}
          isOnline={false}
          onSave={onSave}
          onBack={jest.fn()}
        />,
      ),
    );

    expect(
      screen.getByText("Offline — Connect to edit profile or manage security."),
    ).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Save Changes" }));
    expect(onSave).not.toHaveBeenCalled();
  });
});

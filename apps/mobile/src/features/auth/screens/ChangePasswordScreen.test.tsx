import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import { ApiError } from "@/shared/transport";
import { ChangePasswordScreen } from "./ChangePasswordScreen";

jest.mock("expo-haptics", () => ({
  notificationAsync: jest.fn(async () => undefined),
  NotificationFeedbackType: { Success: "success", Error: "error" },
}));

function wrap(ui: React.ReactElement) {
  return (
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">{ui}</I18nProvider>
    </ThemeProvider>
  );
}

describe("ChangePasswordScreen", () => {
  it("submits currentPassword and newPassword when policy is satisfied", async () => {
    const onSubmit = jest.fn(async () => undefined);

    await render(
      wrap(
        <ChangePasswordScreen
          isOnline
          onSubmit={onSubmit}
          onBack={jest.fn()}
        />,
      ),
    );

    await fireEvent.changeText(
      screen.getByLabelText("Current Password"),
      "OldPassword1!",
    );
    await fireEvent.changeText(
      screen.getByLabelText("New Password"),
      "NewPassword2@",
    );
    await fireEvent.changeText(
      screen.getByLabelText("Confirm New Password"),
      "NewPassword2@",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Update Password" }),
    );

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        currentPassword: "OldPassword1!",
        newPassword: "NewPassword2@",
      });
    });
  });

  it("maps 422 incorrect currentPassword error clearly", async () => {
    const onSubmit = jest.fn(async () => {
      throw new ApiError({
        status: 422,
        type: "urn:unihub:error:validation",
        title: "Unprocessable Content",
        detail: "Validation failed",
        validationErrors: ["currentPassword: Current password is incorrect."],
      });
    });

    await render(
      wrap(
        <ChangePasswordScreen
          isOnline
          onSubmit={onSubmit}
          onBack={jest.fn()}
        />,
      ),
    );

    await fireEvent.changeText(
      screen.getByLabelText("Current Password"),
      "WrongPass1!",
    );
    await fireEvent.changeText(
      screen.getByLabelText("New Password"),
      "NewPassword2@",
    );
    await fireEvent.changeText(
      screen.getByLabelText("Confirm New Password"),
      "NewPassword2@",
    );
    await fireEvent.press(
      screen.getByRole("button", { name: "Update Password" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Current password is incorrect.")).toBeTruthy();
    });
  });
});

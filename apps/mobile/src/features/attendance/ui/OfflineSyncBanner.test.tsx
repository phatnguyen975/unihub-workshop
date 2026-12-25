import { fireEvent, render, screen } from "@testing-library/react-native";
import { I18nProvider } from "@/shared/i18n";
import { ThemeProvider } from "@/shared/theme";
import { OfflineSyncBanner } from "./OfflineSyncBanner";

function renderBanner(props: {
  isOnline: boolean;
  pendingSyncCount: number;
  onPress?: () => void;
}) {
  return render(
    <ThemeProvider initialPreference="light">
      <I18nProvider initialLocale="en">
        <OfflineSyncBanner {...props} />
      </I18nProvider>
    </ThemeProvider>,
  );
}

describe("OfflineSyncBanner", () => {
  it("renders nothing when online with zero pending scans", async () => {
    await renderBanner({ isOnline: true, pendingSyncCount: 0 });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows offline message with pending count when offline", async () => {
    const onPress = jest.fn();
    await renderBanner({ isOnline: false, pendingSyncCount: 3, onPress });

    const button = screen.getByRole("button");
    expect(button).toBeTruthy();
    expect(screen.getByText("Offline — 3 scans waiting to sync")).toBeTruthy();

    fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("shows pending sync message when online with queued scans", async () => {
    await renderBanner({ isOnline: true, pendingSyncCount: 2 });
    expect(screen.getByText("2 scans pending sync")).toBeTruthy();
  });
});

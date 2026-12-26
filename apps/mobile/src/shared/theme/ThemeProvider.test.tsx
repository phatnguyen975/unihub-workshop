import { act, render, screen } from "@testing-library/react-native";
import { Pressable, Text } from "react-native";
import { ThemeProvider, useTheme } from "./ThemeProvider";
import type { ThemePreference } from "./tokens";

function ThemeProbe() {
  const { preference, mode, setPreference } = useTheme();
  return (
    <>
      <Text testID="pref">{preference}</Text>
      <Text testID="mode">{mode}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Switch dark"
        onPress={() => setPreference("dark")}
      />
    </>
  );
}

describe("ThemeProvider", () => {
  it("syncs preference when initialPreference updates after mount", async () => {
    const view = await render(
      <ThemeProvider initialPreference="system">
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("pref").props.children).toBe("system");

    await view.rerender(
      <ThemeProvider initialPreference="dark">
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("pref").props.children).toBe("dark");
    expect(screen.getByTestId("mode").props.children).toBe("dark");
  });

  it("invokes onPreferenceChange when preference changes", async () => {
    const onPreferenceChange = jest.fn<void, [ThemePreference]>();

    await render(
      <ThemeProvider
        initialPreference="light"
        onPreferenceChange={onPreferenceChange}
      >
        <ThemeProbe />
      </ThemeProvider>,
    );

    const button = screen.getByRole("button", { name: "Switch dark" });
    await act(async () => {
      button.props.onClick?.();
      button.props.onPress?.();
    });

    expect(onPreferenceChange).toHaveBeenCalledWith("dark");
    expect(screen.getByTestId("pref").props.children).toBe("dark");
  });
});

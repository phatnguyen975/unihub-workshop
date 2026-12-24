import { render, screen } from "@testing-library/react-native";
import { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import HomeScreen from "@/app/index";
import { AppProviders } from "@/bootstrap/providers";

const testMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

describe("mobile tooling smoke", () => {
  it("renders the starter screen inside AppProviders", async () => {
    await render(
      <AppProviders
        initialLocale="en"
        initialTheme="light"
        initialSafeAreaMetrics={testMetrics}
      >
        <HomeScreen />
      </AppProviders>,
    );
    expect(screen.getByText("UniHub Mobile")).toBeTruthy();
    expect(screen.getByText("STAFF")).toBeTruthy();
  });

  it("validates schemas with Zod and constructs a QueryClient", () => {
    const schema = z.object({
      workshopId: z.string().min(1),
    });

    expect(schema.parse({ workshopId: "ws-1" })).toEqual({
      workshopId: "ws-1",
    });

    const client = new QueryClient();
    expect(client).toBeInstanceOf(QueryClient);
    client.clear();
  });
});

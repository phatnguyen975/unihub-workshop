import { render, screen } from "@testing-library/react-native";
import { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import HomeScreen from "@/app/index";

describe("mobile tooling smoke", () => {
  it("renders the starter screen with React Native Testing Library", async () => {
    await render(<HomeScreen />);
    expect(screen.getByText("UniHub Mobile")).toBeTruthy();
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

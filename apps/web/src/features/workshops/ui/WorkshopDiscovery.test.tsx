import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { Workshop } from "../model/discovery";
import type { WorkshopService } from "../services/contract";
import { WorkshopDiscovery } from "./WorkshopDiscovery";

function workshop(id: string, slug: string, title: string): Workshop {
  return {
    workshopId: id,
    slug,
    poster: "design",
    title: { en: title, vi: title },
    startsAt: "2026-12-20T02:00:00Z",
    endsAt: "2026-12-20T05:00:00Z",
    timezone: "Asia/Ho_Chi_Minh",
    price: 0,
    currency: "VND",
    seats: 10,
    location: "Room A101",
    published: true,
    speakers: [],
    description: null,
    brochure: null,
  };
}

const service: WorkshopService = {
  async list() {
    return {
      empty: false,
      items: [
        workshop("ws-one", "workshop-one", "Workshop One"),
        workshop("ws-two", "workshop-two", "Workshop Two"),
      ],
      featured: [],
    };
  },
  async detail() {
    return null;
  },
};

function renderDiscovery(registeredWorkshopIds?: ReadonlySet<string>) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <LocaleProvider>
        <MemoryRouter initialEntries={["/workshops"]}>
          <WorkshopDiscovery
            userRole="STUDENT"
            service={service}
            registeredWorkshopIds={registeredWorkshopIds}
          />
        </MemoryRouter>
      </LocaleProvider>
    </QueryClientProvider>,
  );
}

describe("WorkshopDiscovery registered badge", () => {
  it("badges only the registered workshop card", async () => {
    renderDiscovery(new Set(["ws-two"]));

    expect(await screen.findByText("Workshop One")).toBeInTheDocument();
    expect(screen.getByText("Workshop Two")).toBeInTheDocument();
    expect(screen.getAllByText("Registered")).toHaveLength(1);
  });

  it("shows no badge when no workshop is registered", async () => {
    renderDiscovery(new Set());

    expect(await screen.findByText("Workshop One")).toBeInTheDocument();
    expect(screen.queryByText("Registered")).not.toBeInTheDocument();
  });
});

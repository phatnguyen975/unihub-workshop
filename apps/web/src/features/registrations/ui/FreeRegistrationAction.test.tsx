import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { STUDENT_ID, createWalletService } from "../data/mock";
import type { RegistrationDetail } from "../model/wallet";
import { FreeRegistrationAction } from "./FreeRegistrationAction";
import type { FreeRegistrationWorkshopInfo } from "./FreeRegistrationDialog";

const workshop: FreeRegistrationWorkshopInfo = {
  workshopId: "ws-design-sprint",
  slug: "design-sprint",
  title: "Design Sprint",
  startsAt: "2026-12-20T02:00:00Z",
  endsAt: "2026-12-20T05:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "Room A101",
  price: 0,
  seats: 12,
};

describe("FreeRegistrationAction", () => {
  it("does not flash the register CTA while the active lookup is pending", async () => {
    const detail = await createWalletService(
      "happy",
    ).findActiveRegistrationForWorkshop(STUDENT_ID, "ws-design-sprint");
    expect(detail).not.toBeNull();

    const service = createWalletService("happy");
    const lookup: {
      promise?: Promise<RegistrationDetail | null>;
      resolve?: (value: RegistrationDetail | null) => void;
    } = {};
    lookup.promise = new Promise((resolve) => {
      lookup.resolve = resolve;
    });
    vi.spyOn(service, "findActiveRegistrationForWorkshop").mockImplementation(
      () => lookup.promise!,
    );

    render(
      <MemoryRouter>
        <LocaleProvider>
          <FreeRegistrationAction
            studentId={STUDENT_ID}
            workshop={workshop}
            service={service}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: "Register for free" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View ticket" }),
    ).not.toBeInTheDocument();

    lookup.resolve?.(detail);

    expect(
      await screen.findByRole("link", { name: "View ticket" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Register for free" }),
    ).not.toBeInTheDocument();
  });
});

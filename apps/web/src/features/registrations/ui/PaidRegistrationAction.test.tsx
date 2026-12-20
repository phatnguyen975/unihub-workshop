import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { createWalletService, STUDENT_ID } from "../data/mock";
import type { RegistrationDetail } from "../model/wallet";
import { PaidRegistrationAction } from "./PaidRegistrationAction";
import type { PaidRegistrationWorkshopInfo } from "./PaidRegistrationDialog";

const paidWorkshop: PaidRegistrationWorkshopInfo = {
  workshopId: "ws-ai-lab",
  slug: "ai-lab",
  title: "Applied AI Lab",
  startsAt: "2026-12-20T05:00:00Z",
  endsAt: "2026-12-20T07:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "B204",
  price: 120000,
  currency: "VND",
  seats: 12,
};

function renderAction(
  workshop: PaidRegistrationWorkshopInfo = paidWorkshop,
  scenario = "paid-happy",
) {
  const service = createWalletService(scenario);
  const onSessionExpired = vi.fn();
  const onSeatsChanged = vi.fn();
  render(
    <MemoryRouter>
      <LocaleProvider>
        <PaidRegistrationAction
          studentId={STUDENT_ID}
          workshop={workshop}
          service={service}
          onSessionExpired={onSessionExpired}
          onSeatsChanged={onSeatsChanged}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
  return { service, onSessionExpired, onSeatsChanged };
}

describe("PaidRegistrationAction", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("does not flash the reserve CTA while the active lookup is pending", async () => {
    const detail = await createWalletService(
      "existing-confirmed",
    ).findActiveRegistrationForWorkshop(STUDENT_ID, "ws-ai-lab");
    expect(detail).not.toBeNull();

    const service = createWalletService("paid-happy");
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
          <PaidRegistrationAction
            studentId={STUDENT_ID}
            workshop={paidWorkshop}
            service={service}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );

    expect(
      screen.queryByRole("button", { name: "Reserve a seat" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "View ticket" }),
    ).not.toBeInTheDocument();

    lookup.resolve?.(detail);

    expect(
      await screen.findByRole("link", { name: "View ticket" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Reserve a seat" }),
    ).not.toBeInTheDocument();
  });

  it("renders Reserve a seat for an eligible paid workshop and updates to View ticket after confirmation", async () => {
    const user = userEvent.setup();
    renderAction();

    const cta = await screen.findByRole("button", { name: "Reserve a seat" });
    await user.click(cta);

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await user.click(await screen.findByRole("button", { name: /Pay /i }));

    await screen.findByRole("heading", { name: "Your ticket is ready" });
    await user.click(screen.getAllByRole("button", { name: "Close" })[1]!);

    expect(
      await screen.findByRole("link", { name: "View ticket" }),
    ).toBeInTheDocument();
  });

  it("renders Continue payment for an existing PENDING registration and opens at Pay stage", async () => {
    const user = userEvent.setup();
    renderAction(paidWorkshop, "existing-pending");

    const continueBtn = await screen.findByRole("button", {
      name: "Continue payment",
    });
    await user.click(continueBtn);

    expect(
      await screen.findByRole("heading", { name: "Complete payment" }),
    ).toBeInTheDocument();
  });

  it("renders View ticket for an existing CONFIRMED registration", async () => {
    renderAction(paidWorkshop, "existing-confirmed");

    const link = await screen.findByRole("link", { name: "View ticket" });
    expect(link).toHaveAttribute("href", expect.stringMatching(/^\/tickets\//));
  });

  it("renders nothing for free workshops or full workshops", async () => {
    const { rerender } = render(
      <MemoryRouter>
        <LocaleProvider>
          <PaidRegistrationAction
            studentId={STUDENT_ID}
            workshop={{ ...paidWorkshop, price: 0 }}
            service={createWalletService("paid-happy")}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.queryByRole("button")).toBeNull();
    });

    rerender(
      <MemoryRouter>
        <LocaleProvider>
          <PaidRegistrationAction
            studentId={STUDENT_ID}
            workshop={{ ...paidWorkshop, seats: 0 }}
            service={createWalletService("paid-happy")}
            onSessionExpired={vi.fn()}
          />
        </LocaleProvider>
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.queryByRole("button")).toBeNull();
    });
  });
});

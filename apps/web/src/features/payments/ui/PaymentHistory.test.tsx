import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import {
  createMockPaymentService,
  type MockPaymentScenario,
} from "../data/mock";
import { clearPaymentViewCache } from "../model/paymentCache";
import { PaymentHistory } from "./PaymentHistory";

function renderHistory(scenario: MockPaymentScenario = "happy") {
  clearPaymentViewCache();
  const service = createMockPaymentService(scenario);
  const onSessionExpired = vi.fn();
  render(
    <MemoryRouter initialEntries={["/payments"]}>
      <LocaleProvider>
        <PaymentHistory
          studentId="stu-01"
          service={service}
          onSessionExpired={onSessionExpired}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
  return { service, onSessionExpired };
}

describe("PaymentHistory", () => {
  it("renders newest-first payment cards and supports Load more", async () => {
    const user = userEvent.setup();
    renderHistory("happy");

    expect(
      await screen.findByText("Applied AI Systems & Prompt Engineering Lab"),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);

    await user.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => {
      expect(screen.getAllByRole("listitem")).toHaveLength(6);
    });
  });

  it("filters by status and shows empty-filtered state with Show all", async () => {
    const user = userEvent.setup();
    renderHistory("empty-filtered");

    await screen.findByText(/Design Sprint/);
    await user.click(screen.getByRole("button", { name: "Refunded" }));

    expect(await screen.findByText("No matching payments")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Show all payments" }));
    expect(await screen.findByText(/Design Sprint/)).toBeInTheDocument();
  });

  it("shows empty state when student has no payments", async () => {
    renderHistory("empty");
    expect(await screen.findByText("No payments yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Discover workshops" }),
    ).toHaveAttribute("href", "/workshops");
  });

  it("keeps existing items on continuation failure and allows retry", async () => {
    const user = userEvent.setup();
    const { service } = renderHistory("continuation-fail");

    await screen.findByText("Applied AI Systems & Prompt Engineering Lab");
    await user.click(screen.getByRole("button", { name: "Load more" }));

    expect(
      await screen.findByText(
        "Could not load more payments. Your existing list is still shown.",
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);

    service.scenario?.("happy");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(screen.getAllByRole("listitem")).toHaveLength(6);
    });
  });

  it("calls onSessionExpired on unauthorized response", async () => {
    const { onSessionExpired } = renderHistory("session-expired");
    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
  });
});

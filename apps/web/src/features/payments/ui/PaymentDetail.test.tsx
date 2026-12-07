import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import {
  FOREIGN_PAYMENT_ID,
  createMockPaymentService,
  type MockPaymentScenario,
} from "../data/mock";
import { PaymentDetail } from "./PaymentDetail";

function renderDetail(
  paymentId: string,
  scenario: MockPaymentScenario = "happy",
) {
  const service = createMockPaymentService(scenario);
  const onSessionExpired = vi.fn();
  render(
    <MemoryRouter>
      <LocaleProvider>
        <PaymentDetail
          studentId="stu-01"
          paymentId={paymentId}
          service={service}
          onSessionExpired={onSessionExpired}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
  return { service, onSessionExpired };
}

describe("PaymentDetail", () => {
  it("renders payment facts, masked ref, status explanation and registration link", async () => {
    renderDetail("11111111-1111-4111-8111-111111111102");

    expect(await screen.findByText("Payment Details")).toBeInTheDocument();
    expect(screen.getByText("••••a1b2")).toBeInTheDocument();
    expect(
      screen.getByText(
        "This payment has been completed. Check your linked registration for ticket availability.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View registration" }),
    ).toHaveAttribute("href", "/tickets/aaaa1111-1111-4111-8111-111111111102");
  });

  it("renders identical unavailable state for malformed and foreign IDs", async () => {
    renderDetail("not-a-uuid");
    expect(await screen.findByText("Payment unavailable")).toBeInTheDocument();

    cleanup();
    renderDetail(FOREIGN_PAYMENT_ID);
    expect(await screen.findByText("Payment unavailable")).toBeInTheDocument();
  });

  it("calls onSessionExpired on unauthorized response", async () => {
    const { onSessionExpired } = renderDetail(
      "11111111-1111-4111-8111-111111111101",
      "session-expired",
    );
    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
  });
});

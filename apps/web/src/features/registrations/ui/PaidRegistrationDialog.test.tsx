import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { Context } from "@/shared/ui/useLocale";
import viCopy from "@/shared/ui/vi.json";
import { createWalletService, STUDENT_ID } from "../data/mock";
import { PaidRegistrationDialog } from "./PaidRegistrationDialog";

const workshop = {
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

const handlers = () => ({
  onClose: vi.fn(),
  onConfirmed: vi.fn(),
  onSeatsChanged: vi.fn(),
  onSessionExpired: vi.fn(),
});

function renderDialog(
  service = createWalletService("paid-happy"),
  overrides: Partial<ReturnType<typeof handlers>> = {},
) {
  return render(
    <LocaleProvider>
      <MemoryRouter>
        <PaidRegistrationDialog
          open
          studentId={STUDENT_ID}
          workshop={workshop}
          service={service}
          {...handlers()}
          {...overrides}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("PaidRegistrationDialog", () => {
  it("closes when clicking the backdrop outside the dialog", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog(createWalletService("paid-happy"), { onClose });

    await user.click(screen.getByRole("dialog"));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("opens on the reserve step with the order summary and no payment fields", () => {
    renderDialog();

    expect(
      screen.getByRole("heading", { name: "Reserve your seat" }),
    ).toBeInTheDocument();
    const progress = screen.getByRole("list", {
      name: "Registration progress",
    });
    expect(progress).toBeInTheDocument();
    expect(screen.getByText("Reserve").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(screen.getByText("₫120,000")).toBeInTheDocument();
    expect(screen.getByText("12 seats available")).toBeInTheDocument();
    expect(document.querySelectorAll("input")).toHaveLength(0);
    expect(screen.getByRole("button", { name: "Reserve seat" })).toHaveFocus();
  });

  it("issues one reservation request for a rapid double activation", async () => {
    const service = createWalletService("paid-happy");
    const spy = vi.spyOn(service, "reservePaidWorkshop");
    renderDialog(service);

    const button = screen.getByRole("button", { name: "Reserve seat" });
    fireEvent.click(button);
    fireEvent.click(button);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Complete payment" }),
      ).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it("advances to Pay with a locked amount and confirms into the ticket", async () => {
    const user = userEvent.setup();
    const onConfirmed = vi.fn();
    renderDialog(createWalletService("paid-happy"), { onConfirmed });

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Complete payment" }),
      ).toBeInTheDocument();
    });
    expect(screen.getByText("11 seats available")).toBeInTheDocument();
    expect(screen.getByText("Pay").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(document.querySelectorAll("input")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: /^Pay / }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Your ticket is ready" }),
      ).toBeInTheDocument();
    });

    expect(onConfirmed).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "View ticket" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/tickets\//),
    );
    expect(screen.getByText("Ticket").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
  });

  it("reuses the key for transient errors and starts a new attempt after failure", async () => {
    const user = userEvent.setup();
    const transient = createWalletService("unavailable");
    const transientSpy = vi.spyOn(transient, "reservePaidWorkshop");
    renderDialog(transient);

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "temporarily unavailable",
      );
    });

    transient.scenario("paid-happy");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Complete payment" }),
      ).toBeInTheDocument();
    });
    expect(transientSpy.mock.calls[0]?.[0].idempotencyKey).toBe(
      transientSpy.mock.calls[1]?.[0].idempotencyKey,
    );

    const failed = createWalletService("payment-failed");
    const failedSpy = vi.spyOn(failed, "reservePaidWorkshop");
    renderDialog(failed);
    const dialogs = screen.getAllByRole("dialog");
    const scoped = dialogs[dialogs.length - 1] as HTMLElement;
    const failedReserve = scoped.querySelector(
      ".dialog-actions .btn:last-child",
    ) as HTMLButtonElement;
    await user.click(failedReserve);
    await waitFor(() => {
      expect(
        screen.getAllByRole("heading", { name: "Complete payment" }).length,
      ).toBeGreaterThan(0);
    });
    const payButton = scoped.querySelector(
      ".dialog-actions .btn:last-child",
    ) as HTMLButtonElement;
    await user.click(payButton);
    await waitFor(() => {
      expect(
        screen.getAllByRole("heading", { name: "Payment failed" }).length,
      ).toBeGreaterThan(0);
    });
    const retry = scoped.querySelector(
      ".dialog-actions .btn:last-child",
    ) as HTMLButtonElement;
    await user.click(retry);
    await waitFor(() => {
      expect(failedSpy).toHaveBeenCalledTimes(2);
    });
    expect(failedSpy.mock.calls[0]?.[0].idempotencyKey).not.toBe(
      failedSpy.mock.calls[1]?.[0].idempotencyKey,
    );
  });

  it("keeps pending payments in the waiting state without a ticket", async () => {
    const user = userEvent.setup();
    renderDialog(createWalletService("payment-pending"));

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await user.click(await screen.findByRole("button", { name: /^Pay / }));

    expect(
      await screen.findByRole("heading", { name: "Payment is processing" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View ticket" })).toBeNull();

    await user.click(screen.getByRole("button", { name: "Check status" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Payment is processing" }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByRole("link", { name: "View ticket" })).toBeNull();
  });

  it("confirms only when a status check reports the canonical ticket", async () => {
    const user = userEvent.setup();
    const onConfirmed = vi.fn();
    renderDialog(createWalletService("payment-pending-then-confirmed"), {
      onConfirmed,
    });

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await user.click(await screen.findByRole("button", { name: /^Pay / }));
    await screen.findByRole("heading", { name: "Payment is processing" });

    await user.click(screen.getByRole("button", { name: "Check status" }));
    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Your ticket is ready" }),
      ).toBeInTheDocument();
    });
    expect(onConfirmed).toHaveBeenCalledTimes(1);
  });

  it("shows expiry and offers a fresh booking after a timed-out payment", async () => {
    const user = userEvent.setup();
    renderDialog(createWalletService("payment-timeout"));

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await user.click(await screen.findByRole("button", { name: /^Pay / }));

    expect(
      await screen.findByRole("heading", { name: "Payment not confirmed" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Check status" }));
    expect(
      await screen.findByRole("heading", {
        name: "Your reservation expired",
      }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "View ticket" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("redirects when the session expires", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onSessionExpired = vi.fn();
    renderDialog(createWalletService("session-expired"), {
      onClose,
      onSessionExpired,
    });

    await user.click(screen.getByRole("button", { name: "Reserve seat" }));
    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders Vietnamese copy", () => {
    render(
      <Context.Provider
        value={{
          locale: "vi",
          setLocale: vi.fn(),
          t: (key) => (viCopy as Record<string, string>)[key] ?? key,
        }}
      >
        <MemoryRouter>
          <PaidRegistrationDialog
            open
            studentId={STUDENT_ID}
            workshop={workshop}
            service={createWalletService("paid-happy")}
            {...handlers()}
          />
        </MemoryRouter>
      </Context.Provider>,
    );

    expect(
      screen.getByRole("heading", { name: "Giữ chỗ của bạn" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Giữ chỗ" })).toBeInTheDocument();
  });
});

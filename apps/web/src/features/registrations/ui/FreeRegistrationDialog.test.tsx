import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { createWalletService } from "../data/mock";
import { STUDENT_ID } from "../data/mock/fixtures";
import { FreeRegistrationDialog } from "./FreeRegistrationDialog";

const workshop = {
  workshopId: "ws-new-free-workshop",
  slug: "new-free-workshop",
  title: "New Free Workshop",
  startsAt: "2026-12-20T02:00:00Z",
  endsAt: "2026-12-20T05:00:00Z",
  timezone: "Asia/Ho_Chi_Minh",
  location: "Room A101",
  price: 0,
  seats: 12,
};

function renderDialog(
  service = createWalletService("happy"),
  handlers = {
    onClose: vi.fn(),
    onConfirmed: vi.fn(),
    onCapacityFull: vi.fn(),
    onSessionExpired: vi.fn(),
  },
) {
  return render(
    <LocaleProvider>
      <MemoryRouter>
        <FreeRegistrationDialog
          open
          studentId={STUDENT_ID}
          workshop={workshop}
          service={service}
          {...handlers}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("FreeRegistrationDialog", () => {
  it("confirms free registration and shows View ticket link", async () => {
    const user = userEvent.setup();
    const onConfirmed = vi.fn();
    renderDialog(createWalletService("happy"), {
      onClose: vi.fn(),
      onConfirmed,
      onCapacityFull: vi.fn(),
      onSessionExpired: vi.fn(),
    });

    expect(
      screen.getByRole("heading", { name: "Confirm free registration" }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Confirm registration" }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Registration confirmed" }),
      ).toBeInTheDocument();
    });
    expect(onConfirmed).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: "View ticket" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/tickets\//),
    );
  });

  it("closes when clicking the backdrop outside the dialog", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    renderDialog(createWalletService("happy"), {
      onClose,
      onConfirmed: vi.fn(),
      onCapacityFull: vi.fn(),
      onSessionExpired: vi.fn(),
    });

    await user.click(screen.getByRole("dialog"));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("reuses the same idempotencyKey when retrying after a transient failure", async () => {
    const user = userEvent.setup();
    const service = createWalletService("unavailable");
    const spy = vi.spyOn(service, "registerFreeWorkshop");

    renderDialog(service);

    await user.click(
      screen.getByRole("button", { name: "Confirm registration" }),
    );
    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Registration service is temporarily unavailable",
      );
    });

    service.scenario("happy");
    await user.click(screen.getByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: "Registration confirmed" }),
      ).toBeInTheDocument();
    });

    expect(spy).toHaveBeenCalledTimes(2);
    expect(spy.mock.calls[0]?.[0].workshopId).toBe(workshop.workshopId);
    expect(spy.mock.calls[0]?.[0].idempotencyKey).toBe(
      spy.mock.calls[1]?.[0].idempotencyKey,
    );
  });

  it("redirects on session-expired", async () => {
    const user = userEvent.setup();
    const onSessionExpired = vi.fn();
    const onClose = vi.fn();
    renderDialog(createWalletService("session-expired"), {
      onClose,
      onConfirmed: vi.fn(),
      onCapacityFull: vi.fn(),
      onSessionExpired,
    });

    await user.click(
      screen.getByRole("button", { name: "Confirm registration" }),
    );

    await waitFor(() => {
      expect(onSessionExpired).toHaveBeenCalledTimes(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

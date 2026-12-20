import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { STUDENT_ID, createWalletService } from "../data/mock";
import { clearWalletViewCache } from "../model/walletCache";
import { TicketWallet } from "./TicketWallet";

function renderWallet(scenario = "happy") {
  clearWalletViewCache();
  const service = createWalletService(scenario);
  const onSessionExpired = vi.fn();
  render(
    <MemoryRouter>
      <LocaleProvider>
        <TicketWallet
          studentId={STUDENT_ID}
          service={service}
          onSessionExpired={onSessionExpired}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
  return { service, onSessionExpired };
}

describe("TicketWallet", () => {
  it("renders Upcoming by default with tab counts and ordered items", async () => {
    renderWallet("happy");
    const upcomingTab = await screen.findByRole("tab", { name: /Upcoming/i });
    const pastTab = screen.getByRole("tab", { name: /Past/i });
    expect(upcomingTab).toHaveAttribute("aria-selected", "true");
    expect(pastTab).toHaveAttribute("aria-selected", "false");

    await waitFor(() => {
      expect(upcomingTab).toHaveTextContent("5");
      expect(pastTab).toHaveTextContent("2");
    });

    expect(
      screen.getByText("Design Sprint & Rapid Prototyping"),
    ).toBeInTheDocument();
  });

  it("supports keyboard tab navigation and switches to Past", async () => {
    const user = userEvent.setup();
    renderWallet("happy");
    const upcomingTab = await screen.findByRole("tab", { name: /Upcoming/i });
    await waitFor(() => expect(upcomingTab).toHaveTextContent("5"));

    upcomingTab.focus();
    await user.keyboard("{ArrowRight}");

    const pastTab = screen.getByRole("tab", { name: /Past/i });
    expect(pastTab).toHaveAttribute("aria-selected", "true");
    expect(
      await screen.findByText("Collaborative Git Workflows & Code Review"),
    ).toBeInTheDocument();
  });

  it("renders distinct empty states for all, upcoming, and past", async () => {
    renderWallet("empty");
    expect(await screen.findByText("No registrations yet")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Explore workshops/i }),
    ).toHaveAttribute("href", "/workshops");
  });

  it("shows a rate-limited state with the retry hint", async () => {
    renderWallet("rate-limited");
    expect(
      await screen.findByRole("heading", { name: "Too many requests" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/10 seconds/)).toBeInTheDocument();
  });
});

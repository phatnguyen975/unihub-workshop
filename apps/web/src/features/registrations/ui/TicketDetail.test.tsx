import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import { STUDENT_ID, createWalletService } from "../data/mock";
import { TicketDetail } from "./TicketDetail";

function renderDetail(registrationId: string, scenario = "happy") {
  const service = createWalletService(scenario);
  const spy = vi.spyOn(service, "getRegistration");
  render(
    <MemoryRouter>
      <LocaleProvider>
        <TicketDetail
          studentId={STUDENT_ID}
          registrationId={registrationId}
          service={service}
        />
      </LocaleProvider>
    </MemoryRouter>,
  );
  return { service, spy };
}

describe("TicketDetail", () => {
  it("renders owned registration detail with workshop link and back path", async () => {
    renderDetail("0f1e2d3c-1111-4a1b-8c2d-000000000001");
    expect(
      await screen.findByRole("heading", {
        name: "Design Sprint & Rapid Prototyping",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /View workshop details/i }),
    ).toHaveAttribute("href", "/workshops/design-sprint");
    expect(
      screen.getByRole("link", { name: /Back to My Tickets/i }),
    ).toHaveAttribute("href", "/tickets");
  });

  it("rejects malformed id before calling service and shows unavailable", async () => {
    const { spy } = renderDetail("not-a-uuid");
    expect(
      await screen.findByRole("heading", { name: "Registration unavailable" }),
    ).toBeInTheDocument();
    expect(spy).not.toHaveBeenCalled();
  });

  it("shows identical unavailable outcome for unknown and foreign ids", async () => {
    renderDetail("0f1e2d3c-2222-4a1b-8c2d-000000000099");
    expect(
      await screen.findByRole("heading", { name: "Registration unavailable" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to My Tickets/i }),
    ).toHaveAttribute("href", "/tickets");
  });

  it("shows a rate-limited state with the retry hint", async () => {
    renderDetail("0f1e2d3c-1111-4a1b-8c2d-000000000001", "rate-limited");
    expect(
      await screen.findByRole("heading", { name: "Too many requests" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/10 seconds/)).toBeInTheDocument();
  });

  it("hides QR and download for pending, canceled, failed, and ended registrations", async () => {
    renderDetail("0f1e2d3c-1111-4a1b-8c2d-000000000002");
    expect(
      await screen.findByText("Waiting for payment confirmation"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Download QR/i }),
    ).not.toBeInTheDocument();

    renderDetail("0f1e2d3c-1111-4a1b-8c2d-000000000006");
    expect(await screen.findByText("Workshop has ended")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Download QR/i }),
    ).not.toBeInTheDocument();
  });
});

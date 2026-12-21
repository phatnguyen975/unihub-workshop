import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { MemberAdminService } from "../../services/memberAdminService";
import { MemberListPage } from "./MemberListPage";

const memberA = {
  id: "550e8400-e29b-41d4-a716-446655440001",
  email: "alice@techclub.org",
  fullName: "Alice Nguyen",
  role: "STAFF" as const,
  phoneNumber: "+84901234567",
  avatarUrl: null,
  isActive: true,
  isTemporaryPassword: false,
  lastLoginAt: "2026-09-08T10:15:00Z",
  createdAt: "2026-08-01T07:00:00Z",
};

const memberB = {
  ...memberA,
  id: "550e8400-e29b-41d4-a716-446655440002",
  email: "bob@techclub.org",
  fullName: "Bob Tran",
  isActive: false,
};

function makeService(
  overrides?: Partial<MemberAdminService>,
): MemberAdminService {
  return {
    listMembers: vi.fn().mockResolvedValue({
      ok: true,
      items: [memberA],
      nextCursor: "c1",
      hasMore: true,
    }),
    getMember: vi.fn(),
    provisionMember: vi.fn(),
    updateMemberStatus: vi.fn(),
    ...overrides,
  };
}

function renderPage(
  service: MemberAdminService,
  initialEntry = "/organizer/members",
) {
  return render(
    <LocaleProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <MemberListPage
          service={service}
          onSessionExpired={vi.fn()}
          onAddMember={vi.fn()}
          onToggleStatus={vi.fn()}
        />
      </MemoryRouter>
    </LocaleProvider>,
  );
}

describe("MemberListPage", () => {
  it("renders members, caller omission note and loads next page without duplicates", async () => {
    const listMembers = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        items: [memberA],
        nextCursor: "c1",
        hasMore: true,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [memberA, memberB],
        nextCursor: null,
        hasMore: false,
      });

    renderPage(makeService({ listMembers }));

    expect(await screen.findByText("Alice Nguyen")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Account settings/i }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("Bob Tran")).toBeInTheDocument();
    expect(screen.getAllByText("Alice Nguyen")).toHaveLength(1);
  });

  it("shows filtered empty state and clears filters", async () => {
    const listMembers = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        items: [],
        nextCursor: null,
        hasMore: false,
      })
      .mockResolvedValueOnce({
        ok: true,
        items: [memberA],
        nextCursor: null,
        hasMore: false,
      });

    renderPage(makeService({ listMembers }), "/organizer/members?role=STAFF");

    expect(await screen.findByText("No matching members")).toBeInTheDocument();
    await userEvent.click(
      screen.getAllByRole("button", { name: "Clear filters" })[0],
    );
    await waitFor(() =>
      expect(screen.getByText("Alice Nguyen")).toBeInTheDocument(),
    );
  });

  it("shows recoverable error state and retries", async () => {
    const listMembers = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, code: "unavailable" })
      .mockResolvedValueOnce({
        ok: true,
        items: [memberA],
        nextCursor: null,
        hasMore: false,
      });

    renderPage(makeService({ listMembers }));

    expect(
      await screen.findByText("Unable to load members"),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Alice Nguyen")).toBeInTheDocument();
  });
});

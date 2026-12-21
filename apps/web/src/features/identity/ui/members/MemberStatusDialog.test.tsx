import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { MemberAdminService } from "../../services/memberAdminService";
import { MemberStatusDialog } from "./MemberStatusDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

const activeMember = {
  id: "550e8400-e29b-41d4-a716-446655440001",
  email: "alice@techclub.org",
  fullName: "Alice Nguyen",
  role: "STAFF" as const,
  phoneNumber: null,
  avatarUrl: null,
  isActive: true,
  isTemporaryPassword: false,
  lastLoginAt: null,
  createdAt: "2026-08-01T07:00:00Z",
};

function makeService(
  overrides?: Partial<MemberAdminService>,
): MemberAdminService {
  return {
    listMembers: vi.fn(),
    getMember: vi.fn(),
    provisionMember: vi.fn(),
    updateMemberStatus: vi.fn().mockResolvedValue({
      ok: true,
      userId: activeMember.id,
      isActive: false,
      updatedAt: "2026-09-09T14:30:00Z",
    }),
    ...overrides,
  };
}

describe("MemberStatusDialog", () => {
  it("suspends member on confirm and updates canonical state", async () => {
    const service = makeService();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <MemberStatusDialog
          member={activeMember}
          service={service}
          onClose={onClose}
          onSuccess={onSuccess}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Suspend member" }),
    );
    await waitFor(() => {
      expect(service.updateMemberStatus).toHaveBeenCalledWith(
        activeMember.id,
        false,
      );
      expect(onSuccess).toHaveBeenCalledWith({
        userId: activeMember.id,
        isActive: false,
        updatedAt: "2026-09-09T14:30:00Z",
      });
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("keeps status unchanged and offers retry on 503", async () => {
    const onSuccess = vi.fn();
    const service = makeService({
      updateMemberStatus: vi.fn().mockResolvedValue({
        ok: false,
        code: "service-unavailable",
        retryAfterSeconds: 30,
      }),
    });

    render(
      <LocaleProvider>
        <MemberStatusDialog
          member={activeMember}
          service={service}
          onClose={vi.fn()}
          onSuccess={onSuccess}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "Suspend member" }),
    );
    expect(
      await screen.findByText(/Member status was not changed/i),
    ).toBeInTheDocument();
    expect(onSuccess).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });
});

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { MemberAdminService } from "../../services/memberAdminService";
import { ProvisionMemberDialog } from "./ProvisionMemberDialog";

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute("open");
  };
});

function makeService(overrides?: Partial<MemberAdminService>): MemberAdminService {
  return {
    listMembers: vi.fn(),
    getMember: vi.fn(),
    provisionMember: vi.fn().mockResolvedValue({
      ok: true,
      userId: "660f9511-f3ac-52e5-b827-557766551002",
      email: "carol@techclub.org",
      fullName: "Carol Danvers",
      role: "STAFF",
      organizationId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
    }),
    updateMemberStatus: vi.fn(),
    ...overrides,
  };
}

describe("ProvisionMemberDialog", () => {
  it("submits valid staff payload and closes on 201", async () => {
    const service = makeService();
    const onSuccess = vi.fn();
    const onClose = vi.fn();

    render(
      <LocaleProvider>
        <ProvisionMemberDialog
          open
          service={service}
          onClose={onClose}
          onSuccess={onSuccess}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    expect(
      screen.queryByRole("option", { name: "Student" }),
    ).not.toBeInTheDocument();

    await userEvent.type(
      screen.getByLabelText("Email address"),
      "carol@techclub.org",
    );
    await userEvent.type(
      screen.getByLabelText("Full name"),
      "Carol Danvers",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    await waitFor(() => {
      expect(service.provisionMember).toHaveBeenCalledWith({
        email: "carol@techclub.org",
        fullName: "Carol Danvers",
        phoneNumber: undefined,
        role: "STAFF",
      });
      expect(onSuccess).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("shows inline conflict error and keeps dialog open on 409", async () => {
    const onClose = vi.fn();
    const service = makeService({
      provisionMember: vi.fn().mockResolvedValue({
        ok: false,
        code: "conflict",
        detail: "exists",
      }),
    });

    render(
      <LocaleProvider>
        <ProvisionMemberDialog
          open
          service={service}
          onClose={onClose}
          onSuccess={vi.fn()}
          onSessionExpired={vi.fn()}
        />
      </LocaleProvider>,
    );

    await userEvent.type(
      screen.getByLabelText("Email address"),
      "dup@techclub.org",
    );
    await userEvent.type(screen.getByLabelText("Full name"), "Dup User");
    await userEvent.click(
      screen.getByRole("button", { name: "Create account" }),
    );

    expect(
      await screen.findByText("An account with this email already exists."),
    ).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });
});

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { LocaleProvider } from "@/shared/ui/locale";
import type { MemberAdminService } from "../../services/memberAdminService";
import { MemberDetailPage } from "./MemberDetailPage";

const MEMBER_ID = "550e8400-e29b-41d4-a716-446655440001";
const SELF_ID = "550e8400-e29b-41d4-a716-446655440099";

const studentDetail = {
  id: MEMBER_ID,
  organizationId: "3fa85f64-5717-4562-b3fc-2c963f66afa6",
  organizationName: "Tech Club",
  email: "student@techclub.org",
  fullName: "Student One",
  role: "STUDENT" as const,
  phoneNumber: "+84901234567",
  avatarUrl: null,
  isActive: true,
  isTemporaryPassword: true,
  studentRecordId: "660e8400-e29b-41d4-a716-446655440009",
  studentNumber: "SE123456",
  studentFaculty: "Software Engineering",
  lastLoginAt: null,
  createdAt: "2026-08-01T07:00:00Z",
  updatedAt: "2026-09-08T10:15:00Z",
};

function makeService(
  overrides?: Partial<MemberAdminService>,
): MemberAdminService {
  return {
    listMembers: vi.fn(),
    getMember: vi.fn().mockResolvedValue({ ok: true, member: studentDetail }),
    provisionMember: vi.fn(),
    updateMemberStatus: vi.fn(),
    ...overrides,
  };
}

describe("MemberDetailPage", () => {
  it("renders enriched organization and student details", async () => {
    render(
      <LocaleProvider>
        <MemoryRouter>
          <MemberDetailPage
            service={makeService()}
            userId={MEMBER_ID}
            currentUserId={SELF_ID}
            onSessionExpired={vi.fn()}
            onToggleStatus={vi.fn()}
          />
        </MemoryRouter>
      </LocaleProvider>,
    );

    expect(await screen.findByText("Student One")).toBeInTheDocument();
    expect(screen.getByText("Tech Club")).toBeInTheDocument();
    expect(screen.getByText("SE123456")).toBeInTheDocument();
    expect(screen.getByText("Software Engineering")).toBeInTheDocument();
    expect(screen.getByText("Temporary password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Suspend" })).toBeInTheDocument();
  });

  it("hides suspend button when viewing own profile", async () => {
    render(
      <LocaleProvider>
        <MemoryRouter>
          <MemberDetailPage
            service={makeService()}
            userId={MEMBER_ID}
            currentUserId={MEMBER_ID}
            onSessionExpired={vi.fn()}
            onToggleStatus={vi.fn()}
          />
        </MemoryRouter>
      </LocaleProvider>,
    );

    expect(await screen.findByText("Student One")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Suspend" }),
    ).not.toBeInTheDocument();
  });

  it("shows consistent not-found panel for missing or invalid IDs", async () => {
    render(
      <LocaleProvider>
        <MemoryRouter>
          <MemberDetailPage
            service={makeService({
              getMember: vi
                .fn()
                .mockResolvedValue({ ok: false, code: "not-found" }),
            })}
            userId={MEMBER_ID}
            currentUserId={SELF_ID}
            onSessionExpired={vi.fn()}
          />
        </MemoryRouter>
      </LocaleProvider>,
    );

    expect(await screen.findByText("Member not found")).toBeInTheDocument();
  });
});

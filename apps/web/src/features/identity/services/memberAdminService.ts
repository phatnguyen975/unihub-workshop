import type {
  MemberDetail,
  MemberListQuery,
  MemberSummary,
  ProvisionMemberInput,
  ProvisionableRole,
} from "../model/members";

export type MemberListErrorCode =
  | "unauthorized"
  | "forbidden"
  | "bad-request"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type MemberDetailErrorCode =
  | "invalid-id"
  | "not-found"
  | "unauthorized"
  | "forbidden"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type ProvisionMemberErrorCode =
  | "conflict"
  | "validation"
  | "student-forbidden"
  | "unauthorized"
  | "forbidden"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type UpdateMemberStatusErrorCode =
  | "self-forbidden"
  | "not-found"
  | "validation"
  | "service-unavailable"
  | "unauthorized"
  | "forbidden"
  | "rate-limited"
  | "unavailable"
  | "offline";

export type MemberListResult =
  | {
      ok: true;
      items: MemberSummary[];
      nextCursor: string | null;
      hasMore: boolean;
    }
  | {
      ok: false;
      code: MemberListErrorCode;
      retryAfterSeconds?: number;
    };

export type MemberDetailResult =
  | {
      ok: true;
      member: MemberDetail;
    }
  | {
      ok: false;
      code: MemberDetailErrorCode;
      retryAfterSeconds?: number;
    };

export type ProvisionMemberResult =
  | {
      ok: true;
      userId: string;
      email: string;
      fullName: string;
      role: ProvisionableRole;
      organizationId: string;
    }
  | {
      ok: false;
      code: ProvisionMemberErrorCode;
      detail?: string;
      fieldErrors?: string[];
      retryAfterSeconds?: number;
    };

export type UpdateMemberStatusResult =
  | {
      ok: true;
      userId: string;
      isActive: boolean;
      updatedAt: string;
    }
  | {
      ok: false;
      code: UpdateMemberStatusErrorCode;
      retryAfterSeconds?: number;
    };

export interface MemberAdminService {
  listMembers(
    query: MemberListQuery,
    signal?: AbortSignal,
  ): Promise<MemberListResult>;
  getMember(
    userId: string,
    signal?: AbortSignal,
  ): Promise<MemberDetailResult>;
  provisionMember(input: ProvisionMemberInput): Promise<ProvisionMemberResult>;
  updateMemberStatus(
    userId: string,
    isActive: boolean,
  ): Promise<UpdateMemberStatusResult>;
}

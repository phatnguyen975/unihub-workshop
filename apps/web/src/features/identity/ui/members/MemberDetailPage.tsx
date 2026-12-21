import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import { backLink, btn, btnDanger, btnOutline } from "@/shared/ui/styles";
import type { MemberDetail } from "../../model/members";
import type {
  MemberAdminService,
  MemberDetailErrorCode,
} from "../../services/memberAdminService";
import { MemberRoleBadge, MemberStatusBadge } from "./MemberBadges";

export interface MemberDetailPageProps {
  service: MemberAdminService;
  userId: string;
  currentUserId: string;
  onSessionExpired: () => void;
  onToggleStatus?: (member: MemberDetail) => void;
  statusUpdate?: {
    userId: string;
    isActive: boolean;
    updatedAt: string;
  } | null;
}

export function MemberDetailPage({
  service,
  userId,
  currentUserId,
  onSessionExpired,
  onToggleStatus,
  statusUpdate = null,
}: MemberDetailPageProps) {
  const { t, locale } = useLocale();
  const [loadedMember, setLoadedMember] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorCode, setErrorCode] = useState<MemberDetailErrorCode | null>(
    null,
  );
  const abortRef = useRef<AbortController | null>(null);

  const member =
    loadedMember && statusUpdate && loadedMember.id === statusUpdate.userId
      ? {
          ...loadedMember,
          isActive: statusUpdate.isActive,
          updatedAt: statusUpdate.updatedAt,
        }
      : loadedMember;

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorCode(null);
    const result = await service.getMember(userId, controller.signal);
    if (controller.signal.aborted) return;

    setLoading(false);
    if (!result.ok) {
      if (result.code === "unauthorized") {
        onSessionExpired();
        return;
      }
      setErrorCode(result.code);
      setLoadedMember(null);
      return;
    }
    setLoadedMember(result.member);
  }, [service, userId, onSessionExpired]);

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    void (async () => {
      const result = await service.getMember(userId, controller.signal);
      if (cancelled || controller.signal.aborted) return;
      setLoading(false);
      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(result.code);
        setLoadedMember(null);
        return;
      }
      setErrorCode(null);
      setLoadedMember(result.member);
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [service, userId, onSessionExpired]);

  const isSelf = member?.id === currentUserId;

  return (
    <section className="member-detail-page flex w-full flex-col gap-5">
      <Link to="/organizer/members" className={`${backLink} m-0 gap-1.5`}>
        <ArrowLeft size={16} aria-hidden="true" />
        {t("membersBackToList")}
      </Link>

      {loading ? (
        <div
          className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("membersLoadingDetail")}
        </div>
      ) : errorCode === "invalid-id" || errorCode === "not-found" ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-8 text-center">
          <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
            {t("membersDetailNotFoundTitle")}
          </h1>
          <p className="m-0 max-w-md text-sm text-muted">
            {t("membersDetailNotFoundText")}
          </p>
          <Link to="/organizer/members" className={btn}>
            {t("membersBackToList")}
          </Link>
        </div>
      ) : errorCode ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-8 text-center">
          <h1 id="page-title" tabIndex={-1} className="text-xl font-bold">
            {t(
              errorCode === "rate-limited"
                ? "membersRateLimitTitle"
                : errorCode === "offline"
                  ? "membersOfflineTitle"
                  : "membersErrorTitle",
            )}
          </h1>
          <p className="m-0 max-w-md text-sm text-muted">
            {t(
              errorCode === "rate-limited"
                ? "membersRateLimitText"
                : errorCode === "offline"
                  ? "membersOfflineText"
                  : "membersErrorText",
            )}
          </p>
          <button type="button" className={btn} onClick={() => void load()}>
            {t("retry")}
          </button>
        </div>
      ) : member ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-6 min-[651px]:flex-row min-[651px]:items-center min-[651px]:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar
                name={member.fullName}
                avatarUrl={member.avatarUrl}
                className="size-16 shrink-0 rounded-full border border-line text-lg font-bold"
              />
              <div className="min-w-0">
                <h1
                  id="page-title"
                  tabIndex={-1}
                  className="truncate text-2xl font-bold"
                >
                  {member.fullName}
                </h1>
                <p className="m-0 truncate text-sm text-muted">
                  {member.email}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <MemberRoleBadge role={member.role} />
                  <MemberStatusBadge isActive={member.isActive} />
                  {member.isTemporaryPassword && (
                    <span className="inline-flex items-center rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-xs font-semibold text-[#92400e] dark:bg-[#78350f] dark:text-[#fde68a]">
                      {t("membersTempPasswordBadge")}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {onToggleStatus && !isSelf && (
              <button
                type="button"
                className={`${
                  member.isActive
                    ? `${btnDanger} transition-colors hover:bg-danger/10`
                    : `${btnOutline} transition-colors hover:bg-tint`
                } self-start min-[651px]:self-center`}
                onClick={() => onToggleStatus(member)}
              >
                {t(member.isActive ? "membersSuspend" : "membersRestore")}
              </button>
            )}
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-2xl border border-line bg-surface p-6 min-[651px]:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("membersDetailOrganization")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {member.organizationName ?? member.organizationId}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("membersColPhone")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {member.phoneNumber ?? t("membersNotProvided")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("membersColLastLogin")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {member.lastLoginAt
                  ? formatDateTime(member.lastLoginAt, locale)
                  : t("membersNeverSignedIn")}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("membersDetailCreatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {formatDateTime(member.createdAt, locale)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                {t("membersDetailUpdatedAt")}
              </dt>
              <dd className="mt-1 text-sm font-medium text-ink">
                {formatDateTime(member.updatedAt, locale)}
              </dd>
            </div>
          </dl>

          {(member.studentNumber || member.studentFaculty) && (
            <div className="rounded-2xl border border-line bg-surface p-6">
              <h2 className="mb-4 text-base font-bold">
                {t("membersDetailStudentInfo")}
              </h2>
              <dl className="grid grid-cols-1 gap-4 min-[651px]:grid-cols-2">
                {member.studentNumber && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {t("membersDetailStudentNumber")}
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-ink">
                      {member.studentNumber}
                    </dd>
                  </div>
                )}
                {member.studentFaculty && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                      {t("membersDetailStudentFaculty")}
                    </dt>
                    <dd className="mt-1 text-sm font-medium text-ink">
                      {member.studentFaculty}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}

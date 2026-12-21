import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { Search, UserPlus, X } from "lucide-react";
import { Avatar } from "@/shared/ui/Avatar";
import { useLocale } from "@/shared/ui/useLocale";
import { formatDateTime } from "@/shared/lib/format";
import {
  btn,
  btnDanger,
  btnOutline,
  btnSecondary,
  fieldInput,
  notice,
  noticeErrorFlat,
} from "@/shared/ui/styles";
import { CustomSelect } from "./CustomSelect";
import {
  mergeMembersById,
  normalizeSearchQuery,
  parseMemberActiveParam,
  parseMemberRoleParam,
  type MemberRole,
  type MemberSummary,
} from "../../model/members";
import type {
  MemberAdminService,
  MemberListErrorCode,
} from "../../services/memberAdminService";
import { MemberRoleBadge, MemberStatusBadge } from "./MemberBadges";

export interface MemberListPageProps {
  service: MemberAdminService;
  onSessionExpired: () => void;
  onAddMember?: () => void;
  onToggleStatus?: (member: MemberSummary) => void;
  reloadToken?: number;
  statusUpdate?: { userId: string; isActive: boolean } | null;
}

export function MemberListPage({
  service,
  onSessionExpired,
  onAddMember,
  onToggleStatus,
  reloadToken = 0,
  statusUpdate = null,
}: MemberListPageProps) {
  const { t, locale } = useLocale();
  const [searchParams, setSearchParams] = useSearchParams();

  const roleFilter = parseMemberRoleParam(searchParams.get("role"));
  const activeFilter = parseMemberActiveParam(searchParams.get("isActive"));
  const qFilter = normalizeSearchQuery(searchParams.get("q"));
  const hasFilters =
    roleFilter !== undefined ||
    activeFilter !== undefined ||
    qFilter !== undefined;

  const [searchDraft, setSearchDraft] = useState(qFilter ?? "");
  const [rawItems, setItems] = useState<MemberSummary[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorCode, setErrorCode] = useState<MemberListErrorCode | null>(null);
  const [continuationError, setContinuationError] = useState(false);

  const requestSeq = useRef(0);
  const abortRef = useRef<AbortController | null>(null);

  const items = statusUpdate
    ? rawItems.map((item) =>
        item.id === statusUpdate.userId
          ? { ...item, isActive: statusUpdate.isActive }
          : item,
      )
    : rawItems;

  const fetchPage = useCallback(
    async (cursor: string | null, append: boolean) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++requestSeq.current;

      if (append) {
        setLoadingMore(true);
        setContinuationError(false);
      } else {
        setLoading(true);
        setErrorCode(null);
        setContinuationError(false);
      }

      const result = await service.listMembers(
        {
          role: roleFilter,
          isActive: activeFilter,
          q: qFilter,
          cursor,
        },
        controller.signal,
      );

      if (seq !== requestSeq.current || controller.signal.aborted) return;

      if (append) setLoadingMore(false);
      else setLoading(false);

      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        if (append) {
          setContinuationError(true);
        } else {
          setErrorCode(result.code);
          setItems([]);
          setHasMore(false);
          setNextCursor(null);
        }
        return;
      }

      setItems((prev) =>
        append ? mergeMembersById(prev, result.items) : result.items,
      );
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    },
    [service, roleFilter, activeFilter, qFilter, onSessionExpired],
  );

  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const seq = ++requestSeq.current;

    void (async () => {
      const result = await service.listMembers(
        {
          role: roleFilter,
          isActive: activeFilter,
          q: qFilter,
          cursor: null,
        },
        controller.signal,
      );
      if (seq !== requestSeq.current || controller.signal.aborted) return;
      setLoading(false);
      setContinuationError(false);
      if (!result.ok) {
        if (result.code === "unauthorized") {
          onSessionExpired();
          return;
        }
        setErrorCode(result.code);
        setItems([]);
        setHasMore(false);
        setNextCursor(null);
        return;
      }
      setErrorCode(null);
      setItems(result.items);
      setNextCursor(result.nextCursor);
      setHasMore(result.hasMore);
    })();
    return () => {
      controller.abort();
    };
  }, [
    service,
    roleFilter,
    activeFilter,
    qFilter,
    onSessionExpired,
    reloadToken,
  ]);

  const updateParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("cursor");
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearchParams(new URLSearchParams(), { replace: true });
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    updateParam("q", normalizeSearchQuery(searchDraft));
  };

  const errorCopy = (code: MemberListErrorCode) => {
    if (code === "rate-limited") {
      return {
        title: t("membersRateLimitTitle"),
        text: t("membersRateLimitText"),
      };
    }
    if (code === "offline") {
      return {
        title: t("membersOfflineTitle"),
        text: t("membersOfflineText"),
      };
    }
    return {
      title: t("membersErrorTitle"),
      text: t("membersErrorText"),
    };
  };

  return (
    <section className="members-page flex w-full flex-col gap-5">
      <div className="flex flex-col gap-3 min-[651px]:flex-row min-[651px]:items-start min-[651px]:justify-between">
        <div>
          <h1
            id="page-title"
            tabIndex={-1}
            className="text-[1.75rem] font-bold"
          >
            {t("membersTitle")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("membersSubtitle")}</p>
        </div>
        {onAddMember && (
          <button
            type="button"
            className={`${btn} self-start`}
            onClick={onAddMember}
          >
            <UserPlus size={18} aria-hidden="true" />
            {t("membersAdd")}
          </button>
        )}
      </div>

      <p className={`${notice} m-0 py-3 text-muted [&_a]:mt-0! [&_a]:inline!`}>
        {t("membersSelfNote")}{" "}
        <Link to="/account/settings" className="font-semibold text-brand">
          {t("settingsNavLabel")}
        </Link>
      </p>

      <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 min-[768px]:flex-row min-[768px]:items-end">
        <form
          className="flex flex-1 flex-col gap-1.5"
          onSubmit={handleSearchSubmit}
        >
          <label htmlFor="members-search" className="text-sm font-semibold">
            {t("membersSearchLabel")}
          </label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              id="members-search"
              type="search"
              maxLength={200}
              className={`${fieldInput} pl-10`}
              placeholder={t("membersSearchPlaceholder")}
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />
          </div>
        </form>

        <div className="flex flex-col gap-1.5 min-[768px]:w-44">
          <label htmlFor="members-role" className="text-sm font-semibold">
            {t("membersRoleFilter")}
          </label>
          <CustomSelect
            id="members-role"
            label={t("membersRoleFilter")}
            value={roleFilter ?? ""}
            options={[
              { value: "", label: t("membersFilterAll") },
              { value: "ORGANIZER", label: t("roleOrganizer") },
              { value: "STAFF", label: t("roleStaff") },
              { value: "STUDENT", label: t("roleStudent") },
            ]}
            onChange={(value) =>
              updateParam("role", (value as MemberRole) || undefined)
            }
          />
        </div>

        <div className="flex flex-col gap-1.5 min-[768px]:w-44">
          <label htmlFor="members-status" className="text-sm font-semibold">
            {t("membersStatusFilter")}
          </label>
          <CustomSelect
            id="members-status"
            label={t("membersStatusFilter")}
            value={
              activeFilter === undefined ? "" : activeFilter ? "true" : "false"
            }
            options={[
              { value: "", label: t("membersFilterAll") },
              { value: "true", label: t("membersStatusActive") },
              { value: "false", label: t("membersStatusSuspended") },
            ]}
            onChange={(value) => updateParam("isActive", value || undefined)}
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            className={`${btnOutline} min-h-12 gap-1.5 whitespace-nowrap`}
            onClick={clearFilters}
          >
            <X size={16} aria-hidden="true" />
            {t("membersClearFilters")}
          </button>
        )}
      </div>

      {loading ? (
        <div
          className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted"
          role="status"
          aria-live="polite"
        >
          {t("membersLoading")}
        </div>
      ) : errorCode ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold">
            {errorCopy(errorCode).title}
          </h2>
          <p className="m-0 max-w-md text-sm text-muted">
            {errorCopy(errorCode).text}
          </p>
          <button
            type="button"
            className={btn}
            onClick={() => void fetchPage(null, false)}
          >
            {t("retry")}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-surface p-8 text-center">
          <h2 className="text-lg font-semibold">
            {t(
              hasFilters ? "membersEmptyFilteredTitle" : "membersEmptyAllTitle",
            )}
          </h2>
          <p className="m-0 max-w-md text-sm text-muted">
            {t(hasFilters ? "membersEmptyFilteredText" : "membersEmptyAllText")}
          </p>
          {hasFilters ? (
            <button
              type="button"
              className={btnSecondary}
              onClick={clearFilters}
            >
              {t("membersClearFilters")}
            </button>
          ) : (
            onAddMember && (
              <button type="button" className={btn} onClick={onAddMember}>
                <UserPlus size={18} aria-hidden="true" />
                {t("membersAdd")}
              </button>
            )
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div
            role="region"
            aria-label={t("membersTableLabel")}
            tabIndex={0}
            className="overflow-x-auto rounded-2xl border border-line bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-canvas text-xs font-semibold uppercase tracking-wide text-muted">
                  <th className="px-4 py-3">{t("membersColMember")}</th>
                  <th className="px-4 py-3">{t("membersColRole")}</th>
                  <th className="px-4 py-3">{t("membersColStatus")}</th>
                  <th className="px-4 py-3">{t("membersColPhone")}</th>
                  <th className="px-4 py-3">{t("membersColLastLogin")}</th>
                  <th className="px-4 py-3 text-right">
                    {t("membersColActions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((member) => (
                  <tr
                    key={member.id}
                    className="transition-colors hover:bg-canvas/60"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar
                          name={member.fullName}
                          avatarUrl={member.avatarUrl}
                          className="size-10 shrink-0 rounded-full border border-line text-xs font-bold"
                        />
                        <div className="min-w-0">
                          <Link
                            to={`/organizer/members/${encodeURIComponent(member.id)}`}
                            className="block truncate font-semibold text-ink hover:text-brand"
                          >
                            {member.fullName}
                          </Link>
                          <span className="block truncate text-xs text-muted">
                            {member.email}
                          </span>
                          {member.isTemporaryPassword && (
                            <span className="mt-0.5 inline-block rounded bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-medium text-[#92400e] dark:bg-[#78350f] dark:text-[#fde68a]">
                              {t("membersTempPasswordBadge")}
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <MemberRoleBadge role={member.role} />
                    </td>
                    <td className="px-4 py-3">
                      <MemberStatusBadge isActive={member.isActive} />
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {member.phoneNumber ?? t("membersNotProvided")}
                    </td>
                    <td className="px-4 py-3 text-muted">
                      {member.lastLoginAt
                        ? formatDateTime(member.lastLoginAt, locale)
                        : t("membersNeverSignedIn")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          to={`/organizer/members/${encodeURIComponent(member.id)}`}
                          className={`${btnOutline} min-h-9 px-3 py-1.5 text-xs no-underline transition-colors hover:bg-tint hover:no-underline`}
                        >
                          {t("membersViewDetail")}
                        </Link>
                        {onToggleStatus && (
                          <button
                            type="button"
                            className={`${
                              member.isActive
                                ? `${btnDanger} transition-colors hover:bg-danger/10`
                                : `${btnOutline} transition-colors hover:bg-tint`
                            } min-h-9 px-3 py-1.5 text-xs`}
                            onClick={() => onToggleStatus(member)}
                          >
                            {t(
                              member.isActive
                                ? "membersSuspend"
                                : "membersRestore",
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {continuationError && (
            <div
              className={`${noticeErrorFlat} flex items-center justify-between gap-3`}
            >
              <span>{t("membersContinuationError")}</span>
              <button
                type="button"
                className={btnSecondary}
                onClick={() => void fetchPage(nextCursor, true)}
              >
                {t("retry")}
              </button>
            </div>
          )}

          {hasMore && (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                className={btnSecondary}
                disabled={loadingMore}
                onClick={() => void fetchPage(nextCursor, true)}
              >
                {loadingMore ? t("membersLoadingMore") : t("membersLoadMore")}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
